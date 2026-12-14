"""
The five KPIs: definitions, and the rules that turn a series into a verdict.

notebooks/kpis.ipynb states the same definitions (cell 5) and rules (cell 3).
export_dashboard_data.py uses this module, so the site shows the numbers the
notebook computes. Change a rule in both places, or make the notebook import
this module.
"""

import pandas as pd

FLAT_PCT = 5       # a move smaller than this, as % of the start value, is flat
RECENT_YEARS = 10  # recent window: latest year vs last reading >= 10 years earlier

KPIS = [
    dict(id="gdp", kpi="Real GDP per capita", tier="Official", column="gdp_per_capita_const",
         source="indicators.csv", better="higher", unit="constant 2015 US$",
         formula="GDP in constant 2015 US$ / mid-year population (World Bank NY.GDP.PCAP.KD)",
         limits="National average: says nothing about who received it. Real pesos at the "
                "2015 exchange rate, so growth matches real peso growth; not adjusted "
                "for price differences between countries."),
    dict(id="infant-mortality", kpi="Infant mortality", tier="Lived", column="infant_mortality",
         source="indicators.csv", better="lower", unit="deaths per 1,000 live births",
         formula="Deaths before age 1 per 1,000 live births in the same year "
                 "(SP.DYN.IMRT.IN)",
         limits="UN inter-agency modelled estimate, published on a lag; no 2025 value. "
                "National rate only, no regional split."),
    dict(id="gini", kpi="Gini index", tier="Lived", column="gini",
         source="indicators.csv", better="lower", unit="index, 0-100", since=2000,
         formula="Gini coefficient x 100 (SI.POV.GINI), from the PSA Family Income and "
                 "Expenditure Survey: household consumption 1985-1997, household "
                 "income 2000-2023 (World Bank PIP)",
         limits="14 survey readings, none before 1985; gaps are unmeasured years. "
                "Income and consumption Ginis do not compare, so the verdict uses "
                "2000-2023 only. Measures spread, not level."),
    dict(id="remittances", kpi="Remittance dependence", tier="Lived", column="remittances",
         source="indicators.csv", better="lower", unit="% of GDP",
         formula="Personal remittances received / GDP x 100 (BX.TRF.PWKR.DT.GD.ZS)",
         limits="A share: it falls when GDP grows faster than remittances, even if "
                "families receive more. Lower-is-better is a judgment: less of the "
                "country's income resting on work abroad."),
    dict(id="rice", kpi="Kilos of rice per day's minimum wage", tier="Lived",
         column="rice_kg_per_day_wage", source="wage_rice.csv", better="higher",
         unit="kg of regular-milled rice",
         formula="ncr_min_wage_daily / rice_regular_milled_ncr: day-weighted annual "
                 "average NCR non-agriculture minimum wage incl. COLA (NWPC wage orders) "
                 "/ PSA annual average NCR retail price of regular-milled rice per kg",
         limits="NCR minimum-wage earners only; the minimum is a legal floor and "
                "informal workers can earn below it. Regular-milled rice only. One food "
                "item, not the cost of living. PSA rice series changes in 2018."),
]


def change(s, start, end):
    a, b = s[start], s[end]
    return dict(start=start, start_value=a, end=end, end_value=b,
                change=b - a,
                change_pct=(b / a - 1) * 100,
                annual_pct=((b / a) ** (1 / (end - start)) - 1) * 100)


def windows(s):
    s = s.dropna()
    latest = s.index.max()
    recent_start = s.index[s.index <= latest - RECENT_YEARS].max()
    return change(s, s.index.min(), latest), change(s, recent_start, latest)


def direction(change_pct, better):
    signed = change_pct if better == "higher" else -change_pct
    if signed > FLAT_PCT:
        return "better"
    if signed < -FLAT_PCT:
        return "worse"
    return "flat"


def verdict(long_dir, recent_dir):
    if long_dir == recent_dir == "better":
        return "improved"
    if long_dir == recent_dir == "worse":
        return "worsened"
    return "mixed"


def load(processed_dir):
    """The table the notebook builds: indicators joined with the rice ratio."""
    df = pd.read_csv(processed_dir / "indicators.csv", index_col="year")
    wage_rice = pd.read_csv(processed_dir / "wage_rice.csv", index_col="year")
    return df.join(wage_rice["rice_kg_per_day_wage"])


def scorecard(df):
    """One record per KPI: the verdict, its two windows, and the full series."""
    cards = []
    for k in KPIS:
        series = df[k["column"]].loc[k.get("since"):].dropna()
        long_run, recent = windows(series)
        long_dir = direction(long_run["change_pct"], k["better"])
        recent_dir = direction(recent["change_pct"], k["better"])
        everything = df[k["column"]].dropna()
        cards.append({
            **{key: k[key] for key in ("id", "kpi", "tier", "column", "source", "better",
                                       "unit", "formula", "limits")},
            "since": k.get("since"),
            "long_run": {key: _plain(v) for key, v in long_run.items()},
            "recent": {key: _plain(v) for key, v in recent.items()},
            "long_direction": long_dir,
            "recent_direction": recent_dir,
            "verdict": verdict(long_dir, recent_dir),
            # Every reading, including any before `since`, so a chart can show
            # the whole record while the verdict uses only the comparable part.
            "series": [{"year": int(y), "value": _plain(v)} for y, v in everything.items()],
        })
    return cards


def _plain(value):
    # numpy scalars -> plain Python, rounded so the JSON stays readable.
    if hasattr(value, "item"):
        value = value.item()
    return round(value, 4) if isinstance(value, float) else value
