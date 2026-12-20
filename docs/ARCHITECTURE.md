# Project Architecture

## Pipeline Overview

Three pipelines, each ingest -> transform -> validate.
`scripts/run_pipeline.py` runs them in this order and stops at the first
failure. `--offline` skips the three ingest steps; `--notebooks` executes
the notebooks after the data steps.

```
MAIN
World Bank API, PH, 16 indicators
  -> scripts/ingest.py           -> data/raw/world_bank_ph_indicators.json
  -> scripts/transform.py        -> data/processed/indicators.csv     66 years x 21 columns
                                    data/processed/indicators.json    same table, dashboard shape
                                    data/processed/cleaning-report.json
  -> scripts/validate.py         25 checks
  -> scripts/validate_events.py  9 checks on data/reference/year_events.json
  -> scripts/query.py            -> output/query-results.md           5 SQL questions

PEERS                                        (validate_peers.py reads indicators.csv)
World Bank API, PH TH VN ID MY, 5 indicators
  -> scripts/ingest_peers.py     -> data/raw/world_bank_peers.json
  -> scripts/transform_peers.py  -> data/processed/peers.csv          330 country-years
  -> scripts/validate_peers.py   7 checks

WAGE-RICE
PSA OpenSTAT API (rice)  +  NWPC PDF -> data/raw/ncr_wage_orders.csv (hand-transcribed)
  -> scripts/ingest_wage_rice.py     -> data/raw/psa_rice_prices.json
                                        data/raw/nwpc_daily_minimum_wage_non_agriculture_2026-09-02.pdf
  -> scripts/transform_wage_rice.py  -> data/processed/wage_rice.csv  36 years
  -> scripts/validate_wage_rice.py   18 checks

ANALYSIS                                    reads data/processed/
  notebooks/insights.ipynb       indicators.csv                -> output/figures/01-*.png ... 05-*.png
  notebooks/segmentation.ipynb   indicators.csv, peers.csv     -> output/figures/seg-*.png
  notebooks/kpis.ipynb           indicators.csv, wage_rice.csv -> output/figures/kpi-*.png

SITE
  -> scripts/export_dashboard_data.py  -> dashboard/src/data/*.json     imported at build time
                                          dashboard/public/data/        CSVs, ledger.sqlite
  dashboard/  Vite + React app "The Ledger" -> dist/ -> GitHub Pages
```

## Directory Structure

```
dep-data-engineering-xeind/
├── data/
│   ├── raw/                        # source snapshots, committed
│   │   ├── world_bank_ph_indicators.json
│   │   ├── world_bank_peers.json
│   │   ├── psa_rice_prices.json
│   │   ├── ncr_wage_orders.csv     # hand-transcribed from the NWPC PDF
│   │   └── nwpc_daily_minimum_wage_non_agriculture_2026-09-02.pdf
│   ├── reference/
│   │   ├── presidencies.csv        # lookup for query.py
│   │   └── year_events.json        # 258 contextual events, 1960–2025
│   └── processed/
│       ├── indicators.csv
│       ├── indicators.json
│       ├── cleaning-report.json
│       ├── peers.csv
│       └── wage_rice.csv
├── scripts/
│   ├── run_pipeline.py             # one entry point, runs everything below in order
│   ├── indicators.py               # the 16 indicator codes — single source of truth
│   ├── ingest.py                   # main: fetch
│   ├── transform.py                # main: reshape + derive
│   ├── validate.py                 # main: data quality gate
│   ├── validate_events.py          # main: contextual events quality gate
│   ├── query.py                    # main: run sql/ against indicators.csv
│   ├── ingest_peers.py             # peers: fetch
│   ├── transform_peers.py          # peers: reshape
│   ├── validate_peers.py           # peers: data quality gate
│   ├── ingest_wage_rice.py         # wage-rice: fetch rice, check transcription
│   ├── transform_wage_rice.py      # wage-rice: annualise + ratio
│   ├── validate_wage_rice.py       # wage-rice: data quality gate
│   ├── kpis.py                     # the five KPIs and their verdict rules
│   └── export_dashboard_data.py    # last step: writes everything the site reads
├── sql/                            # 5 business questions, one file each
├── notebooks/
│   ├── insights.ipynb
│   ├── segmentation.ipynb
│   └── kpis.ipynb
├── output/
│   ├── figures/                    # exported charts
│   └── query-results.md
├── dashboard/                      # Vite + React app, "The Ledger"
│   ├── index.html
│   ├── src/
│   │   ├── pages.ts                # every page: path, title, audience question
│   │   ├── views/                  # one file per page
│   │   ├── components/             # layout, charts, jump menu, theme toggle
│   │   ├── lib/                    # formatting, cohorts, peers, datasets
│   │   ├── styles/tokens.css       # colours, type, rules; light and dark
│   │   └── data/                   # types.ts; the *.json here is generated, not committed
│   ├── public/data/                # generated CSVs and ledger.sqlite, not committed
│   ├── scripts/
│   │   ├── write_route_pages.mjs   # after the build: index.html at every address
│   │   └── check_pages.mjs         # loads every page at 375 and 1440 px
│   └── dist/                       # build output, not committed
├── docs/
│   ├── ARCHITECTURE.md
│   ├── CLEANING-NOTES.md
│   ├── DATA-SOURCES.md
│   ├── LIMITATIONS.md
│   ├── PEERS.md
│   ├── SCHEMA.md
│   ├── STAKEHOLDER-BRIEF.md
│   └── WAGE-RICE.md
├── requirements.txt
└── README.md
```

## Data Flow

### Run everything (`scripts/run_pipeline.py`)

Runs each script below as a subprocess, in order, with the same Python
interpreter. It stops at the first non-zero exit and names the step. The
main pipeline goes first because `validate_peers.py` compares the Philippine
peer rows against `indicators.csv`.

### Ingest (`scripts/ingest.py`)

Loops the 16 codes in `scripts/indicators.py`, requests each with retries and
exponential backoff, follows pagination, and writes one JSON snapshot holding
every response plus the request URLs and a UTC pull timestamp. A failed
indicator is reported and the process exits non-zero rather than writing a
silently incomplete file.

### Transform (`scripts/transform.py`)

Pivots to one row per year over a fixed 1960–2025 index, casts to float, and
adds five derived columns — growth rate, index-to-1960, life-expectancy gain,
a chained CPI index rebased to 2024, and the peso conversion. Nothing is
imputed or smoothed. See [CLEANING-NOTES.md](./CLEANING-NOTES.md).

### Validate (`scripts/validate.py`, `scripts/validate_events.py`)

25 checks covering index completeness, column coverage, plausible ranges,
monotonic population, and the CPI base year, plus 9 checks on
`data/reference/year_events.json` (year coverage, schema, HTTPS source URLs,
date-year match, word cap, uniqueness). These are the gates between the
pipeline and anything that consumes its output.

### Query (`scripts/query.py`)

Loads `indicators.csv` and `data/reference/presidencies.csv` into an
in-memory SQLite database, runs every file in `sql/`, and writes the results
to `output/query-results.md`. No database file is kept.

### Peers (`scripts/*_peers.py`)

Reuses the main ingest's fetch and retry code, with one paginated request
per indicator covering all five countries. The transform writes a long table,
one row per country-year, and indexes each country's GDP to its own 1960
value. Seven checks gate it. See [PEERS.md](./PEERS.md).

### Wage-rice (`scripts/*_wage_rice.py`)

Ingest pulls NCR rice prices from two PSA OpenSTAT tables and downloads the
NWPC wage-order PDF. It checks the PDF hash against the hand-transcribed
`ncr_wage_orders.csv`, and with Ghostscript installed, checks the rows too.
The transform joins the two rice tables at 2018, turns wage orders into a
day-weighted annual wage, and divides. Eighteen checks gate it. See
[WAGE-RICE.md](./WAGE-RICE.md).

### Notebooks (`notebooks/`)

Read only from `data/processed/` and write only to `output/figures/`. They
are committed with outputs embedded, so GitHub renders every chart.

### Export (`scripts/export_dashboard_data.py`)

The last pipeline step. It writes everything the site reads, so the site
never computes a headline number itself:

- the processed tables as JSON, and the three CSVs for download
- `kpis.json`: the five KPIs and verdicts, from `scripts/kpis.py`
- `checks.json`: every check each validator prints
- `presidencies.json` and `queries.json`: the results of the `sql/` files,
  run the way `query.py` runs them
- `ledger.sqlite`: the database `query.py` builds, for the SQL page
- `sources.json`, `pipeline.json`, `limitations.json`, `cleaning-report.json`

The generated files are not committed; the deploy rebuilds them.

### Site (`dashboard/`)

"The Ledger", a Vite + React app with ten pages: the five-KPI front page,
one page per KPI, any year, a birth cohort, the five neighbours, the ten
administrations, rice and wages, every dataset, SQL in the browser, and
this method. JSON is imported at build time, so there is no runtime data
request except on `/sql`, which fetches `ledger.sqlite`.

`.github/workflows/pages.yml` runs `run_pipeline.py --offline` first, so a
failed check stops the deploy, then builds the app and uploads `dist/`. It
runs on any push to `main` that touches `dashboard/`, `data/`, `scripts/` or
`sql/`. `npm run check` loads every page the way Pages serves it and fails on
any console error.

## Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| Orchestration | Python stdlib (`subprocess`, `argparse`) | `run_pipeline.py` |
| Ingestion | Python 3.11+ stdlib; pandas for the wage-order check | Fetch and snapshot the APIs and the PDF |
| PDF text | Ghostscript (`gs`), optional | Check the wage-order transcription |
| Query | SQLite (stdlib `sqlite3`) | Business questions in SQL |
| Transform | pandas | Reshape, derive, write |
| Validation | pandas | Data quality gate |
| Analysis | Jupyter + Plotly | Exploration, figure export |
| App | React + TypeScript + Vite | The site |
| Routing | React Router | Ten pages, clean URLs |
| Styling | Tailwind CSS v4 + `tokens.css` | Yearbook design tokens, light and dark |
| Charts | Observable Plot; hand-drawn SVG sparklines | KPI, cohort and neighbour charts |
| Tables | TanStack Table | Search, sort and column picker on `/data` |
| SQL in the browser | sql.js (SQLite in WASM) | Runs the `sql/` files on `/sql` |
| Jump menu | cmdk | ⌘K search across pages, measures, years |
| Motion | motion | Ranking rows reorder on `/neighbours` |
| Page checks | Playwright | `npm run check` |
| Deployment | GitHub Pages via Actions | Static hosting |

## Design Decisions

### Why one indicator registry?

`docs/DATA-SOURCES.md`, `dep-cohort1.md`, and `ingest.py` had each drifted to
a different indicator list — 11, a different 11, and 10. `scripts/indicators.py`
now defines the codes, column names, and units once, and both `ingest.py` and
`transform.py` import it.

### Why the site computes no headline number

Every KPI value, verdict and SQL result on the site comes from the export,
which runs the same Python and SQL as the notebooks and `query.py`. A second
implementation in TypeScript would drift. The site only computes what
depends on the visitor's input: a birth year, a chosen year, an edited query.

### Why a table-first design

The question is about 65 years of exact numbers, and the audience will want
to check them. So the site reads like a statistical yearbook: tables with
ruled lines, tabular figures, and charts inside the cells (sparklines, bars)
or beside the tables, never instead of them. Every chart has its numbers in
a table on the same page.

### Why SQLite in the browser, not DuckDB

The plan named DuckDB-WASM. Run against the same data, DuckDB failed
`sql/01` with a GROUP BY error and returned 49 rows instead of 6 for
`sql/03`, because it divides integers as floats and `year / 10 * 10` stops
producing decades. `query.py` runs on SQLite, so the SQL page uses sql.js
and loads the database file `query.py` builds. All five queries match
`output/query-results.md`, and the page says so when they do.

### Why a copy of index.html at every address

GitHub Pages has no rewrite rules. With only a `404.html` fallback, every
deep link such as `/year/1975` came back as HTTP 404 with a console error,
which crawlers and link previews read as a missing page. After the build,
`write_route_pages.mjs` writes `index.html` at all 145 real addresses;
unknown addresses still get a true 404.

### When charts animate, and when they do not

Only the neighbours ranking moves: rows slide to their new rank as the year
changes, because the reorder is the point. Nothing animates on page load.
Under `prefers-reduced-motion` the rows jump instead of sliding.

### Colour

Paper, ink and one red accent, defined in `dashboard/src/styles/tokens.css`
for light and dark. Every text colour passes WCAG AA in both modes; the
values were computed with a contrast script, not picked by eye. The five
countries use a validated categorical scale, assigned by country and never
by rank. Three light-mode country colours fall below 3:1 against the paper,
so every chart that uses them carries direct labels and a table. The red
accent marks emphasis and links; it never means "worse". Better and worse
read from a glyph and a word: ▲ Improved, – Mixed, ▼ Worsened.
