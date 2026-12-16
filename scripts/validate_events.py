"""
Data quality checks on data/reference/year_events.json.

Run: python scripts/validate_events.py
Exits non-zero if any check fails, so it can gate the pipeline.
"""

import json
import sys
from pathlib import Path

from indicators import END_YEAR, START_YEAR
from validate import check

ROOT = Path(__file__).resolve().parents[1]
EVENTS_FILE = ROOT / "data" / "reference" / "year_events.json"

VALID_SCOPES = {"ph", "global", "price"}
VALID_TAGS = {"economy", "politics", "disaster", "conflict", "health", "everyday"}
MAX_WORDS = 18


def validate():
    if not EVENTS_FILE.exists():
        raise SystemExit(f"{EVENTS_FILE} not found.")

    events = json.loads(EVENTS_FILE.read_text(encoding="utf-8"))
    results = []

    check(results, "year_events.json is a non-empty list", isinstance(events, list) and len(events) > 0, f"{len(events)} entries")

    years_present = {e.get("year") for e in events if isinstance(e, dict)}
    missing_years = [y for y in range(START_YEAR, END_YEAR + 1) if y not in years_present]
    check(
        results,
        f"every year {START_YEAR}-{END_YEAR} has at least one event",
        not missing_years,
        f"missing: {missing_years}" if missing_years else f"{len(years_present)}/66 years",
    )

    bad_scope = [e.get("year") for e in events if e.get("scope") not in VALID_SCOPES]
    check(results, "every event has a valid scope (ph, global, price)", not bad_scope, f"invalid in: {bad_scope[:5]}" if bad_scope else "")

    bad_tag = [e.get("year") for e in events if e.get("tag") not in VALID_TAGS]
    check(results, "every event has a valid tag", not bad_tag, f"invalid in: {bad_tag[:5]}" if bad_tag else "")

    bad_url = [e.get("year") for e in events if not str(e.get("url", "")).startswith("https://")]
    check(results, "every event cites an https:// source URL", not bad_url, f"bad URL in: {bad_url[:5]}" if bad_url else "")

    missing_source = [e.get("year") for e in events if not str(e.get("source", "")).strip()]
    check(results, "every event names its source", not missing_source, f"missing in: {missing_source[:5]}" if missing_source else "")

    date_mismatch = [
        (e.get("year"), e.get("date"))
        for e in events
        if e.get("date") and not str(e["date"]).startswith(str(e.get("year")))
    ]
    check(results, "every dated event matches its year", not date_mismatch, f"mismatched: {date_mismatch[:5]}" if date_mismatch else "")

    too_long = [e.get("year") for e in events if len(str(e.get("text", "")).split()) > MAX_WORDS]
    check(results, f"every event text is at most {MAX_WORDS} words", not too_long, f"too long in: {too_long[:5]}" if too_long else "")

    seen = set()
    dups = []
    for e in events:
        key = (e.get("year"), str(e.get("text", "")).strip().lower())
        if key in seen:
            dups.append(e.get("year"))
        seen.add(key)
    check(results, "no duplicate (year, text) entries", not dups, f"duplicates in: {dups[:5]}" if dups else "")

    failed = 0
    for name, passed, detail in results:
        mark = "PASS" if passed else "FAIL"
        suffix = f"  ({detail})" if detail else ""
        print(f"[{mark}] {name}{suffix}")
        if not passed:
            failed += 1

    print(f"\n{len(results) - failed}/{len(results)} checks passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(validate())
