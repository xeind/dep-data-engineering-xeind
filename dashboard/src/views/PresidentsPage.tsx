import { useState } from "react";
import presidenciesJson from "../data/presidencies.json";

type Row = {
  president: string;
  term: string;
  years_in_data: number;
  growth_years: number;
  avg_annual_gdp_growth_pct: number;
  total_real_gdp_per_capita_change_pct: number | null;
  avg_inflation_pct: number;
  avg_remittances_pct_gdp: number | null;
};
type Key = keyof Row;

const DATA = presidenciesJson as { query: string; question: string; rows: Row[] };
const MINUS = "−";
const signed = (v: number, d: number) => `${v > 0 ? "+" : v < 0 ? MINUS : ""}${Math.abs(v).toFixed(d)}`;

/**
 * Only the per-year rates are shaded. Total change grows with the length of
 * the term (Marcos Sr. 20 years, Estrada 2), and the remittance share moves
 * with both money sent home and the size of GDP, so those two columns are
 * printed plain.
 */
const COLUMNS: { key: Key; label: string; unit: string; better?: "higher" | "lower"; format: (v: number) => string }[] = [
  { key: "years_in_data", label: "Years", unit: "in office", format: (v) => String(v) },
  { key: "avg_annual_gdp_growth_pct", label: "Growth", unit: "avg % a year, GDP per person", better: "higher", format: (v) => `${signed(v, 2)}%` },
  { key: "total_real_gdp_per_capita_change_pct", label: "Total change", unit: "GDP per person over the term", format: (v) => `${signed(v, 1)}%` },
  { key: "avg_inflation_pct", label: "Inflation", unit: "avg % a year", better: "lower", format: (v) => `${v.toFixed(1)}%` },
  { key: "avg_remittances_pct_gdp", label: "Remittances", unit: "avg % of GDP", format: (v) => `${v.toFixed(2)}%` },
];

// Five steps of ink over paper; the darkest keeps text at WCAG 7.7+ in both modes.
const SHADES = [4, 9, 14, 19, 24];

function shade(rows: Row[], column: (typeof COLUMNS)[number], value: number | null) {
  if (!column.better || value === null) return undefined;
  const values = rows.map((r) => r[column.key]).filter((v): v is number => typeof v === "number");
  const sorted = [...values].sort((a, b) => (column.better === "higher" ? b - a : a - b));
  const rank = sorted.indexOf(value); // 0 = best
  const step = SHADES[Math.min(SHADES.length - 1, Math.floor((rank / values.length) * SHADES.length))];
  // Best gets the darkest shade.
  const strength = SHADES[SHADES.length - 1] + SHADES[0] - step;
  return `color-mix(in srgb, var(--ink) ${strength}%, var(--paper))`;
}

export default function PresidentsPage() {
  const [sort, setSort] = useState<{ key: Key | "order"; desc: boolean }>({ key: "order", desc: false });

  const rows = [...DATA.rows];
  if (sort.key !== "order") {
    const k = sort.key;
    rows.sort((a, b) => {
      const x = a[k], y = b[k];
      if (x === null) return 1; // missing values last, both directions
      if (y === null) return -1;
      const d = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
      return sort.desc ? -d : d;
    });
  }

  const toggle = (key: Key) =>
    setSort((s) => (s.key !== key ? { key, desc: true } : s.desc ? { key, desc: false } : { key: "order", desc: false }));
  const ariaSort = (key: Key) => (sort.key !== key ? "none" : sort.desc ? "descending" : "ascending");

  return (
    <article>
      <h1 className="font-serif text-[length:var(--text-xl)]">Presidents</h1>
      <p className="font-serif text-ink-secondary mt-2 max-w-3xl text-[length:var(--text-lg)]">
        What changed during each administration, from Garcia to Marcos Jr. This shows the years each one governed. It does not
        show who or what caused the change.
      </p>

      <div className="mt-6 flex flex-wrap items-baseline justify-between gap-2 text-xs text-ink-muted">
        <span>Click any column header to sort.</span>
        <span className="sm:hidden">Scroll sideways for more columns →</span>
      </div>

      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[40rem] border-collapse text-sm tabular-nums" style={{ borderTop: "var(--rule-double)", borderBottom: "var(--rule-double)" }}>
          <thead>
            <tr className="text-ink-secondary text-xs" style={{ borderBottom: "var(--rule-dotted)" }}>
              <th scope="col" aria-sort={sort.key === "order" ? "ascending" : "none"} className="bg-paper sticky left-0 z-[1] py-2 pr-4 text-left align-bottom font-normal shadow-[4px_0_6px_-4px_rgba(20,33,61,0.18)] sm:shadow-none">
                <button type="button" onClick={() => setSort({ key: "order", desc: false })} className="hover:text-ink">Administration</button>
              </th>
              {COLUMNS.map((c) => (
                <th key={c.key} scope="col" aria-sort={ariaSort(c.key)} className="px-2 py-2 text-right align-bottom font-normal">
                  <button type="button" onClick={() => toggle(c.key)} className="hover:text-ink text-right">
                    <span className="text-ink-secondary block">{c.label}{sort.key === c.key && <span aria-hidden="true">{sort.desc ? " ▼" : " ▲"}</span>}</span>
                    <span className="text-ink-muted block font-normal">{c.unit}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.president} className="hover:bg-paper-raised" style={{ borderBottom: "var(--rule-hair)" }}>
                {/* Pinned, so the name stays in view when the table scrolls sideways on a phone. */}
                <th scope="row" className="bg-paper sticky left-0 z-[1] py-2.5 pr-4 text-left font-normal shadow-[4px_0_6px_-4px_rgba(20,33,61,0.18)] sm:shadow-none">
                  {r.president}
                  <span className="text-ink-muted block text-xs">{r.term.replace("-", "–")}</span>
                </th>
                {COLUMNS.map((c) => {
                  const v = r[c.key] as number | null;
                  return (
                    <td key={c.key} className="px-2 py-2.5 text-right whitespace-nowrap" style={{ background: shade(DATA.rows, c, v) }}>
                      {v === null ? <span className="text-ink-muted text-xs">no data</span> : c.format(v)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dl className="text-ink-secondary mt-6 grid max-w-4xl gap-x-8 gap-y-3 text-xs sm:grid-cols-2">
        <div><dt className="text-ink inline font-medium">Shading. </dt><dd className="inline">Darker is better, for the two yearly rates only: growth (higher) and inflation (lower). Total change grows with the length of a term, and the remittance share moves with both money sent home and the size of GDP, so those columns are left plain.</dd></div>
        <div><dt className="text-ink inline font-medium">Which years count. </dt><dd className="inline">A year goes to whoever held office for most of it; a 30 June handover goes to the outgoing president. Total change is measured from the year before the term, so no one is credited with what they inherited.</dd></div>
        <div><dt className="text-ink inline font-medium">Gaps. </dt><dd className="inline">Garcia has no total change because 1959 is outside the data, and his growth average rests on 1961 alone. Remittance figures start in 1977, so the Marcos Sr. average covers 1977–1985 only.</dd></div>
        <div><dt className="text-ink inline font-medium">Source. </dt><dd className="inline">The output of <code className="font-mono">{DATA.query}</code>, run by the pipeline on every build.</dd></div>
      </dl>
    </article>
  );
}
