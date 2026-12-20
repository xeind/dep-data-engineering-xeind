# Demo Script — 1960 vs 2025: Who Had It Better?

- **Target length:** ~6 minutes (5–7 minute Demo Day window, ~900 spoken words at ~150 wpm)
- **Live site:** [The Ledger](https://xeind.github.io/dep-data-engineering-xeind/)
- **Audience:** Filipinos asking whether progress is real — the tito at the reunion, the fresh grad deciding whether to leave, and reviewers checking the data engineering behind the numbers.

---

## 1. Cold open: the tito's claim (0:00–0:25)

**[Screen: Home page `/` — headline and one-sentence verdict]**

Every family reunion has the same line: *"Dati, mas madali ang buhay."* Before, life was easier. Your tito remembers when ₱100 fed a whole table and bought a week of groceries.

I wanted to check that against the record, not nostalgia. The question behind this project is simple: **did the average Filipino's life actually get better between 1960 and 2025?**

The short answer sits at the top of the site: **mostly yes, and slower than next door.**

---

## 2. Why one metric is lazy: five KPIs (0:25–1:05)

**[Screen: Home page `/` — five-measure ledger table; scrub the year slider lightly]**

If you only look at Real GDP per capita, the answer looks open-and-shut. Income per person rose from $1,124 in 1960 to $4,066 in 2025 in constant 2015 US dollars — 3.6 times higher.

But GDP per capita is a national average. It hides who gained, who survived, and what a day's pay actually bought. So the ledger tracks four lived-reality measures beside it:

1. **Infant mortality:** down from 62.3 deaths per 1,000 live births in 1960 to 21.7 in 2024 — a 65% drop, though flat since 2014.
2. **Inequality (Gini):** down from 47.7 in 2000 to 39.3 in 2023 on the World Bank's income-based survey. Earlier readings (1985–1997) measured household spending instead of income, so we show them as hollow dots and never compare across the 2000 break.
3. **Remittances:** up from 1.5% of GDP in 1977 to a 12.8% peak in 2005, now 8.5% in 2025.
4. **Kilos of rice per day's NCR minimum wage:** up from 10.4 kg in 1990 to 16.2 kg in 2025.

---

## 3. Data sources and pipeline architecture (1:05–2:05)

**[Screen: Method page `/method` — expand the pipeline list and validation checks]**

Here is the engineering that keeps those numbers honest.

One command — `python scripts/run_pipeline.py` — runs three pipelines in sequence:
- **Main:** 16 World Bank indicators for the Philippines from 1960 to 2025, plus a contextual year-events file.
- **Peers:** 5 core indicators across the Philippines, Thailand, Viet Nam, Indonesia, and Malaysia.
- **Wage-rice:** monthly NCR regular-milled rice prices from two PSA OpenSTAT API tables joined at 2018, paired with 36 years of NWPC minimum wage orders hand-transcribed from the official summary PDF and hash-checked by script.

Nothing is imputed. Blank years stay blank with a documented gap reason. Before anything reaches the site, four validators run **59 automated checks**. GitHub Actions runs the offline pipeline on every push to `main`; if a single check fails, the deploy stops.

---

## 4. What the numbers actually show (2:05–4:25)

### The lost decades and prices (2:05–2:45)

**[Screen: `/kpi/gdp` — point to the 1982 peak, 2004 recovery, and 2020 crash]**

The tito is not making everything up. First, prices really did explode: ₱100 in 1960 has the same purchasing power as **₱14,142** in 2024 pesos.

Second, income per person peaked at $1,898 in 1982, then crashed during the 1980s — the only decade in the dataset with negative average real growth (−0.6% a year alongside 15.6% average inflation). It took **22 years**, until 2004, just to beat 1982. The three deepest single-year drops on record are 2020 (−10.55%), 1984 (−9.69%), and 1985 (−9.37%).

### What a day's minimum wage buys (2:45–3:15)

**[Screen: `/rice` — highlight the 2002–2007 shaded plateau and 2025 row]**

On `/rice`, a day's NCR minimum wage buys 16.2 kg of regular-milled rice in 2025, up from 10.4 kg in 1990. Look closer, though: from **2002 to 2007** it sat between 15.1 and 15.8 kg, and **no single year from 2008 to 2024 matched that plateau**. The 2025 high rests on one year of cheaper rice.

### Health and remittances (3:15–3:45)

**[Screen: `/kpi/remittances`]**

Filipinos live **10.8 years longer** than in 1960 (59.2 to 69.9 years in 2024, still just below the 2020 peak of 70.1). Health improved fastest between 1986 and 1997 (+3.74 years per decade even while income grew just 1.36% a year). Meanwhile, remittances climbed from 1.7% of GDP in the 1970s to 11.2% in the 2000s while domestic growth lagged — looking more like a lifeline than a victory lap.

### Generations and neighbours (3:45–4:25)

**[Screen: `/born/1975` then `/born/2005`, then `/neighbours` in Wealth × Health race view and press Play]**

When you were born matters. Someone born in **1975** saw income per person rise just **6.7%** by age 20. Someone born in **2005** saw it nearly double (**+99.5%**), even with the 2020 crash.

Now compare next door on `/neighbours`. In 1960, the Philippines was **second-richest** of the four neighbours with data ($1,124, right behind Malaysia's $1,266) and **first** on life expectancy and infant survival. By 2025, it is **last of all five** on income ($4,066, behind Viet Nam's $4,308) and **last** on both health measures in 2024.

---

## 5. Checking the numbers live in SQL (4:25–5:05)

**[Screen: `/sql` — click `04 peso purchasing power` or `02 who had it better by presidency`, click Run]**

You do not have to trust my summary. The `/sql` page loads the exact SQLite database built by `scripts/query.py` right inside your browser via WebAssembly (`sql.js`). Every one of the five SQL queries can be edited and re-run live, and the page verifies that its output matches `output/query-results.md`. On `/data`, every processed table is searchable and downloadable as CSV.

---

## 6. Verdict and what this data cannot say (5:05–6:00)

**[Screen: Home page `/` or `/method` Limitations section]**

So: did life get better from 1960 to 2025? **Mostly yes, and slower than next door.** Filipinos today live longer, lose far fewer infants, earn 3.6 times the real income per person, and can buy more rice on a day's NCR minimum wage than in 1990 — yet every neighbour we tracked pulled ahead.

Three honest limits belong beside that verdict:
1. **National averages:** every measure except the rice ratio is a national average; none shows how a specific household, region, or income decile fared.
2. **No causal claims:** `/presidents` shows what changed during each administration, not who caused it.
3. **One floor, one staple:** the rice ratio covers NCR minimum-wage earners (many informal workers earn below that floor) and one food item, not rent, transport, or healthcare.

The site is live at `xeind.github.io/dep-data-engineering-xeind/`, and every chart, notebook, SQL query, and validation check is reproducible offline from the repository.
