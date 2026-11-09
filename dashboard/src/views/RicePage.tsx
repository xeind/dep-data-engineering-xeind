import { Fragment } from "react";
import wageRiceJson from "../data/wage_rice.json";

type Row = {
  year: number;
  ncr_min_wage_daily: number;
  rice_regular_milled_ncr: number;
  rice_kg_per_day_wage: number;
  rice_price_series: string;
  rice_months_reported: number;
};

const ROWS = (wageRiceJson as { rows: Row[] }).rows;
const MAX_KG = Math.max(...ROWS.map((r) => r.rice_kg_per_day_wage));
const FIRST = ROWS[0];
const LAST = ROWS[ROWS.length - 1];

// The plateau the brief names: 2002–2007, which no year from 2008 to 2024 reached.
const PLATEAU = ROWS.filter((r) => r.year >= 2002 && r.year <= 2007);
const PLATEAU_LOW = Math.min(...PLATEAU.map((r) => r.rice_kg_per_day_wage));
const PLATEAU_HIGH = Math.max(...PLATEAU.map((r) => r.rice_kg_per_day_wage));
const BETWEEN = ROWS.filter((r) => r.year >= 2008 && r.year <= 2024);
const BETWEEN_BEST = BETWEEN.reduce((a, b) => (b.rice_kg_per_day_wage > a.rice_kg_per_day_wage ? b : a));
const RECORD = LAST.rice_kg_per_day_wage === MAX_KG;

const peso = (v: number) => `₱${v.toFixed(2)}`;
const kg = (v: number) => `${v.toFixed(1)} kg`;

export default function RicePage() {
  return (
    <article>
      <h1 className="font-serif text-[length:var(--text-xl)]">Rice</h1>
      <p className="font-serif text-ink-secondary mt-2 max-w-3xl text-[length:var(--text-lg)]">
        In {FIRST.year} a day’s NCR minimum wage bought {kg(FIRST.rice_kg_per_day_wage)} of regular-milled rice. In {LAST.year}{" "}
        it bought {kg(LAST.rice_kg_per_day_wage)}{RECORD && ", the most on record"}. From 2002 to 2007 it held at{" "}
        {PLATEAU_LOW.toFixed(1)}–{PLATEAU_HIGH.toFixed(1)} kg, and no year from 2008 to 2024 reached that: the best was{" "}
        {kg(BETWEEN_BEST.rice_kg_per_day_wage)} in {BETWEEN_BEST.year}.
      </p>

      <table className="mt-8 w-full max-w-4xl border-collapse text-sm tabular-nums [--bar-max:4.5rem] sm:[--bar-max:12rem]" style={{ borderTop: "var(--rule-double)", borderBottom: "var(--rule-double)" }}>
        <thead className="bg-paper sticky top-0 z-[1]">
          <tr className="text-ink-secondary text-xs" style={{ borderBottom: "var(--rule-dotted)" }}>
            <th scope="col" className="py-2 pr-3 text-left font-normal">Year</th>
            <th scope="col" className="py-2 pr-3 text-right font-normal">Minimum wage<span className="text-ink-muted block">₱ a day, NCR</span></th>
            <th scope="col" className="py-2 pr-3 text-right font-normal">Rice<span className="text-ink-muted block">₱ per kg</span></th>
            <th scope="col" className="py-2 text-left font-normal sm:pl-3">Kilos a day’s wage buys</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r, i) => {
            const seriesChanged = i > 0 && r.rice_price_series !== ROWS[i - 1].rice_price_series;
            const marked = (r.year >= 2002 && r.year <= 2007) || r.year === LAST.year;
            return (
              <Fragment key={r.year}>
                {seriesChanged && (
                  <tr>
                    <td colSpan={4} className="text-ink-muted py-1.5 text-xs italic" style={{ borderTop: "var(--rule-dotted)", borderBottom: "var(--rule-dotted)" }}>
                      PSA’s rice price series changes from {r.year}: {ROWS[i - 1].rice_price_series} before, {r.rice_price_series} after.
                    </td>
                  </tr>
                )}
                <tr
                  style={{
                    borderBottom: "var(--rule-hair)",
                    background: marked ? "color-mix(in srgb, var(--ink) 6%, var(--paper))" : undefined,
                  }}
                >
                  <th scope="row" className="py-1.5 pr-3 text-left font-normal">{r.year}</th>
                  <td className="py-1.5 pr-3 text-right">{peso(r.ncr_min_wage_daily)}</td>
                  <td className="py-1.5 pr-3 text-right">{peso(r.rice_regular_milled_ncr)}</td>
                  <td className="py-1.5 sm:pl-3">
                    <span className="flex items-center gap-2">
                      <span aria-hidden="true" className="inline-block h-2 shrink-0"
                        // A fixed scale per screen size (--bar-max is the record year), so
                        // bar length stays proportional at every width.
                        style={{ width: `calc(${r.rice_kg_per_day_wage / MAX_KG} * var(--bar-max))`, background: r.year === LAST.year ? "var(--accent)" : "var(--ink-secondary)" }} />
                      <span className={r.year === LAST.year ? "text-ink font-semibold" : "text-ink"}>{r.rice_kg_per_day_wage.toFixed(2)}</span>
                    </span>
                  </td>
                </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>

      <dl className="text-ink-secondary mt-6 grid max-w-4xl gap-x-8 gap-y-3 text-xs sm:grid-cols-2">
        <div><dt className="text-ink inline font-medium">How it is built. </dt><dd className="inline">The day-weighted yearly average of the NCR non-agriculture minimum wage, including COLA, from NWPC wage orders, divided by PSA’s yearly average NCR retail price of regular-milled rice.</dd></div>
        <div><dt className="text-ink inline font-medium">Shaded rows. </dt><dd className="inline">2002–2007, the stretch no later year reached until {LAST.year}, and {LAST.year} itself.</dd></div>
        <div><dt className="text-ink inline font-medium">Who it covers. </dt><dd className="inline">NCR minimum-wage earners only, where the minimum is highest. The minimum is a legal floor: many informal workers earn below it.</dd></div>
        <div><dt className="text-ink inline font-medium">What it leaves out. </dt><dd className="inline">One food item, not the cost of living. The two PSA series differ by up to 0.33 kg a day in the years they overlap.</dd></div>
      </dl>
    </article>
  );
}
