"""
Write everything the dashboard bundles into dashboard/src/data/: the
processed datasets, the KPI scorecard, every validation result, and the
source list.

The dashboard imports these JSON files at build time, so they must be
refreshed after every pipeline run. The Pages workflow runs this script
before `npm run build`.
"""

import json
import re
from contextlib import closing
import shutil
import sqlite3
import subprocess
import sys
from pathlib import Path

import pandas as pd

import kpis
import query
from indicators import COUNTRY_CODE, INDICATORS
from ingest_peers import PEER_COUNTRIES, PEER_INDICATORS
from ingest_wage_rice import PXWEB_BASE, RICE_TABLES, WAGE_PDF_URL
from transform_wage_rice import SPLICE_YEAR
from run_pipeline import PIPELINES

ROOT = Path(__file__).resolve().parent.parent
PROCESSED = ROOT / "data" / "processed"
REFERENCE = ROOT / "data" / "reference"
TARGET = ROOT / "dashboard" / "src" / "data"
PUBLIC = ROOT / "dashboard" / "public" / "data"


def records(csv_path):
    # NaN becomes null so a missing measurement stays visibly missing.
    frame = pd.read_csv(csv_path)
    return json.loads(frame.to_json(orient="records"))


def write(name, payload):
    path = TARGET / name
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n")
    print(f"wrote {path.relative_to(ROOT)}")


def main():
    # The React app lands in the repo after the data pipeline does. Until
    # dashboard/src exists there is nothing to export into, which is not a
    # pipeline failure.
    if not TARGET.parent.is_dir():
        print("SKIPPED: dashboard/src does not exist yet")
        return

    TARGET.mkdir(parents=True, exist_ok=True)

    indicators = json.loads((PROCESSED / "indicators.json").read_text())
    write("indicators.json", indicators)

    write("peers.json", {
        "source": "World Bank API, see docs/PEERS.md",
        "rows": records(PROCESSED / "peers.csv"),
    })

    write("wage_rice.json", {
        "source": "NWPC wage orders and PSA OpenSTAT, see docs/WAGE-RICE.md",
        "rows": records(PROCESSED / "wage_rice.csv"),
    })

    year_events = json.loads((REFERENCE / "year_events.json").read_text())
    write("year_events.json", year_events)

    # The processed CSVs themselves, served for download from the data page,
    # so a download is byte-for-byte what the pipeline produced.
    PUBLIC.mkdir(parents=True, exist_ok=True)
    for name in ("indicators.csv", "peers.csv", "wage_rice.csv"):
        shutil.copyfile(PROCESSED / name, PUBLIC / name)
        print(f"copied {(PUBLIC / name).relative_to(ROOT)}")

    # Per-column coverage and the stated reason for every gap, so the site
    # can say why a cell is blank instead of leaving it empty.
    write("cleaning-report.json", json.loads((PROCESSED / "cleaning-report.json").read_text()))

    write("kpis.json", kpis.scorecard(kpis.load(PROCESSED)))
    write("checks.json", validation_results())
    write("limitations.json", limitations(ROOT / "docs" / "LIMITATIONS.md"))
    write("presidencies.json", presidency_table())
    write("annotations.json", chart_annotations())
    write_sql_page_data()
    # The run order itself, so the method page draws the pipeline that runs.
    write("pipeline.json", {"command": "python scripts/run_pipeline.py",
                            "pipelines": PIPELINES})
    write("sources.json", source_list())


CHECK_LINE = re.compile(r"^\[(PASS|FAIL)\] (.+?)(?:  \((.*)\))?$")


def validation_results():
    """Run every validator in the pipeline and record each check it prints.

    run_pipeline.py has already run these and stopped on any failure, so in a
    normal run every result here is a pass. Reading the printed lines rather
    than importing the validators keeps one output format as the contract.
    """
    results = []
    for pipeline, scripts in PIPELINES.items():
        for script in scripts:
            if not script.startswith("validate"):
                continue
            run = subprocess.run([sys.executable, script], cwd=Path(__file__).parent,
                                 capture_output=True, text=True)
            checks = []
            for line in run.stdout.splitlines():
                match = CHECK_LINE.match(line)
                if match:
                    status, name, detail = match.groups()
                    checks.append({"name": name, "passed": status == "PASS", "detail": detail})
            if not checks:
                raise RuntimeError(f"{script} printed no [PASS]/[FAIL] lines")
            results.append({"pipeline": pipeline, "script": script,
                            "exit_code": run.returncode, "checks": checks})
    return results


PRESIDENCY_SQL = ROOT / "sql" / "02_who_had_it_better_by_presidency.sql"

# Turning points the charts label. Years that state a finding are computed
# from the data; years that mark a method change come from the pipeline.
RICE_BEST_RUN = (2002, 2007)


def chart_annotations():
    """One record per label: chart, kind (point, span or break), year, end,
    label, and series (the peer country a point sits on, else None)."""
    df = kpis.load(PROCESSED)
    out = []

    def add(chart, kind, year, label, end=None, series=None):
        out.append(dict(chart=chart, kind=kind, year=int(year),
                        end=None if end is None else int(end), label=label, series=series))

    gdp = df["gdp_per_capita_const"]
    peak = int(gdp.loc[:1990].idxmax())
    regained = int(gdp.index[(gdp.index > peak) & (gdp > gdp[peak])].min())
    add("kpi:gdp", "point", peak, f"Peak, not passed again until {regained}")
    add("kpi:gdp", "point", regained, f"Passes the {peak} peak")
    worst = int(df["gdp_growth_pct"].idxmin())
    fall = f"{df.loc[worst, 'gdp_growth_pct']:.1f}".replace("-", "−")
    add("kpi:gdp", "point", worst, f"{fall}%, the deepest one-year fall")

    remit = df["remittances"]
    top = int(remit.idxmax())
    add("kpi:remittances", "point", top, f"Peak, {remit[top]:.1f}% of GDP")

    gini_since = next(k["since"] for k in kpis.KPIS if k["id"] == "gini")
    add("kpi:gini", "break", gini_since, "Income surveys from this year on; consumption surveys before")

    rice = df["rice_kg_per_day_wage"]
    start, end = RICE_BEST_RUN
    run, later = rice.loc[start:end], rice.loc[end + 1:2024]
    if run.min() <= later.max():
        raise SystemExit(f"rice: {start}-{end} is no longer above every year from {end + 1} to 2024")
    add("kpi:rice", "span", start, f"{run.min():.1f}–{run.max():.1f} kg, unmatched until 2025", end=end)
    add("kpi:rice", "break", SPLICE_YEAR, "PSA price series changes")

    peers = pd.read_csv(PROCESSED / "peers.csv")
    wide = peers.pivot(index="year", columns="country", values="gdp_per_capita_const")
    ph = wide["Philippines"]
    for country in wide.columns.drop("Philippines"):
        s = wide[country].dropna()
        if s.index[0] > wide.index[0]:
            add("peers:gdp_per_capita_const", "point", s.index[0],
                f"{country} data starts", series=country)
        ahead = s > ph.loc[s.index]
        for year in s.index[1:]:
            if ahead[year] and not ahead[year - 1]:
                add("peers:gdp_per_capita_const", "point", year,
                    f"{country} passes the Philippines", series=country)
    return out


def presidency_table():
    """The result of sql/02, run the way query.py runs it.

    The presidents page shows this query's output, not a second
    implementation of it, so the page and output/query-results.md agree.
    """
    sql_text = PRESIDENCY_SQL.read_text()
    with closing(query.build_database()) as connection:
        frame = pd.read_sql_query(sql_text, connection)
    return {
        "query": PRESIDENCY_SQL.relative_to(ROOT).as_posix(),
        "question": query.read_question(sql_text),
        "rows": json.loads(frame.to_json(orient="records")),
    }


def write_sql_page_data():
    """The SQL page runs the repo's queries in the browser on SQLite.

    Ship the database query.py builds, not CSVs: pandas fixes the column
    types (int64 -> INTEGER), and re-inferring them in the browser could turn
    `year / 10` from integer into float division. Also ship every query with
    its result, so the page can show that its own run matches.
    """
    queries = []
    with closing(query.build_database()) as connection:
        target = PUBLIC / "ledger.sqlite"
        with closing(sqlite3.connect(target)) as copy:
            connection.backup(copy)
        print(f"wrote {target.relative_to(ROOT)}")
        for path in sorted((ROOT / "sql").glob("*.sql")):
            sql_text = path.read_text()
            frame = pd.read_sql_query(sql_text, connection)
            queries.append({
                "file": path.relative_to(ROOT).as_posix(),
                "question": query.read_question(sql_text),
                "sql": sql_text,
                "columns": list(frame.columns),
                "rows": json.loads(frame.to_json(orient="values")),
            })
    write("queries.json", queries)


BULLET = re.compile(r"^- \*\*(.+?)\*\*\s*(.*)$")


def limitations(path):
    """The '- **Title.** text' bullets of LIMITATIONS.md, grouped by '## ' heading.

    The method page shows the document's own words, so it cannot drift from
    the doc. Fails loudly if the doc stops following that shape.
    """
    sections, current, item = [], None, None
    for line in path.read_text().splitlines():
        if line.startswith("## "):
            current = {"heading": line[3:].strip(), "items": []}
            sections.append(current)
            item = None
        elif (match := BULLET.match(line)) and current is not None:
            item = {"title": match.group(1).rstrip("."), "text": match.group(2).strip()}
            current["items"].append(item)
        elif item is not None and line.startswith("  ") and line.strip():
            item["text"] = f"{item['text']} {line.strip()}".strip()
        elif not line.strip():
            item = None
    sections = [s for s in sections if s["items"]]
    if not sections:
        raise RuntimeError(f"{path} has no '- **Title.** text' bullets under '## ' headings")
    for s in sections:
        for i in s["items"]:
            i["text"] = i["text"].replace("`", "")
    return sections


def source_list():
    """Every external source, built from the registries the ingest scripts use."""
    coverage = pd.read_csv(PROCESSED / "indicators.csv", index_col="year")
    world_bank = []
    for code, (column, label, unit) in INDICATORS.items():
        years = coverage[column].dropna().index
        world_bank.append({
            "code": code, "column": column, "label": label, "unit": unit,
            "first_year": int(years.min()), "last_year": int(years.max()), "years": len(years),
            "url": f"https://data.worldbank.org/indicator/{code}?locations={COUNTRY_CODE}",
        })
    events = json.loads((REFERENCE / "year_events.json").read_text())
    wiki_count = sum(1 for e in events if e.get("source") == "Wikipedia")
    return {
        "world_bank": world_bank,
        "peers": {"countries": PEER_COUNTRIES, "indicators": PEER_INDICATORS},
        "psa_rice": [{"series": series, "name": t["name"], "url": f"{PXWEB_BASE}/{t['path']}"}
                     for series, t in RICE_TABLES.items()],
        "nwpc_wage_orders": {"url": WAGE_PDF_URL},
        "year_events": {
            "count": len(events),
            "wikipedia_count": wiki_count,
            "file": "data/reference/year_events.json",
        },
    }


if __name__ == "__main__":
    main()
