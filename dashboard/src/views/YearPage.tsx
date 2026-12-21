import { useRef } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { FIRST_YEAR, LAST_YEAR } from "../pages";
import { formatByUnit, formatChangeByUnit, gapReason, INDICATORS, latest, valueIn } from "../lib/indicators";
import { useYearKeys } from "../lib/useYearKeys";
import YearContextStrip from "../components/YearContextStrip";
import kpisJson from "../data/kpis.json";
import type { Kpi } from "../data/types";

const DEFAULT_YEAR = 1975;

// Columns whose source changed method: readings before `since` do not compare
// with later ones (Gini: consumption to income in 2000).
const BASIS_CHANGE: Record<string, number> = Object.fromEntries(
  (kpisJson as Kpi[]).filter((k) => k.since).map((k) => [k.column, k.since as number]),
);

function change(column: string, unit: string, year: number, then: number, now: { year: number; value: number }) {
  if (now.year === year) return "—";
  const since = BASIS_CHANGE[column];
  if (since && year < since && now.year >= since) return "basis changed";
  return formatChangeByUnit(unit, then, now.value);
}

export default function YearPage() {
  const { year: param } = useParams();
  const year = param === undefined ? DEFAULT_YEAR : Number(param);
  const navigate = useNavigate();
  const valid = Number.isInteger(year) && year >= FIRST_YEAR && year <= LAST_YEAR;

  // h/l and ←/→ step through the years, unless the reader is typing or sliding.
  // The ref, not the rendered year, is the source: a second press (or a held
  // key) can arrive before React re-renders, and must still move on a year.
  const current = useRef(year);
  current.current = year;
  useYearKeys({
    enabled: valid,
    onStep: (delta) => {
      const next = Math.min(LAST_YEAR, Math.max(FIRST_YEAR, current.current + delta));
      if (next === current.current) return;
      current.current = next;
      navigate(`/year/${next}`, { replace: true });
    },
  });

  if (!valid) {
    return (
      <section>
        <h1 className="font-serif text-[length:var(--text-xl)]">Not in the ledger</h1>
        <p className="text-ink-secondary mt-2">The ledger covers {FIRST_YEAR} to {LAST_YEAR}.</p>
        <Link to={`/year/${DEFAULT_YEAR}`} className="text-accent mt-6 inline-block text-sm underline underline-offset-4">Open {DEFAULT_YEAR}</Link>
      </section>
    );
  }

  const measured = INDICATORS.filter((ind) => valueIn(ind.column, year) !== null).length;

  return (
    <article>
      <p className="text-ink-secondary text-xs tracking-widest uppercase">Pick a year</p>
      <h1 className="font-serif sr-only">The Philippines in {year}</h1>

      <nav aria-label="Year" className="mt-3 flex items-center gap-4">
        <Link
          to={`/year/${year - 1}`}
          replace
          aria-label={`Previous year, ${year - 1}`}
          className={`text-ink-secondary hover:text-accent text-sm tabular-nums ${year === FIRST_YEAR ? "pointer-events-none invisible" : ""}`}
        >
          ◀ {year - 1}
        </Link>
        <span aria-hidden="true" className="font-serif text-[length:var(--text-2xl)] leading-none tabular-nums">{year}</span>
        <Link
          to={`/year/${year + 1}`}
          replace
          aria-label={`Next year, ${year + 1}`}
          className={`text-ink-secondary hover:text-accent text-sm tabular-nums ${year === LAST_YEAR ? "pointer-events-none invisible" : ""}`}
        >
          {year + 1} ▶
        </Link>
      </nav>

      <label className="mt-4 block max-w-xl">
        <span className="sr-only">Year</span>
        <input
          type="range"
          min={FIRST_YEAR}
          max={LAST_YEAR}
          value={year}
          onChange={(e) => navigate(`/year/${e.target.value}`, { replace: true })}
          className="w-full accent-[var(--accent)]"
        />
        <span className="text-ink-muted flex justify-between text-xs tabular-nums">
          <span>{FIRST_YEAR}</span>
          <span className="hidden sm:inline">h / l or ← / → step a year</span>
          <span>{LAST_YEAR}</span>
        </span>
      </label>

      <YearContextStrip year={year} limit={4} className="mt-6 max-w-3xl" />

      <p className="font-serif text-ink-secondary mt-6 max-w-3xl text-[length:var(--text-lg)]">
        {measured} of {INDICATORS.length} measures have a reading for {year}. Each sits beside its latest reading.
      </p>

      <table className="mt-6 w-full table-fixed border-collapse text-sm tabular-nums" style={{ borderTop: "var(--rule-double)", borderBottom: "var(--rule-double)" }}>
        <colgroup>
          <col className="w-[42%] sm:w-[46%]" />
          <col className="w-[27%] sm:w-[18%]" />
          <col className="w-[31%] sm:w-[20%]" />
          <col className="hidden sm:table-column sm:w-[16%]" />
        </colgroup>
        <thead>
          <tr className="text-ink-secondary text-left text-xs" style={{ borderBottom: "var(--rule-dotted)" }}>
            <th scope="col" className="py-2 pr-3 font-normal sm:pr-4">Measure</th>
            <th scope="col" className="py-2 pr-3 text-right font-normal sm:pr-4">{year}</th>
            <th scope="col" className="py-2 text-right font-normal sm:pr-4">Latest</th>
            <th scope="col" className="hidden py-2 text-right font-normal sm:table-cell">Change</th>
          </tr>
        </thead>
        <tbody>
          {INDICATORS.map((ind) => {
            const then = valueIn(ind.column, year);
            const now = latest(ind.column);
            return (
              <tr key={ind.column} className="hover:bg-paper-raised min-h-14 align-middle" style={{ borderBottom: "var(--rule-hair)" }}>
                <th scope="row" className="py-2.5 pr-3 text-left font-normal sm:pr-4">
                  <span className="block leading-snug">{ind.label}</span>
                  <span className="text-ink-muted block text-xs leading-snug">{ind.unit}</span>
                </th>
                {then === null ? (
                  <td colSpan={3} className="text-ink-muted py-2.5 pl-2 text-right text-xs leading-snug">
                    <span className="italic">Not measured.</span> {gapReason(ind.column)}
                  </td>
                ) : (
                  <>
                    <td className="text-ink py-2.5 pr-3 text-right font-medium whitespace-nowrap sm:pr-4">{formatByUnit(ind.unit, then)}</td>
                    <td className="py-2.5 text-right whitespace-nowrap sm:pr-4">
                      <span>{formatByUnit(ind.unit, now.value)}</span>
                      <span className="text-ink-muted ml-1.5 hidden text-xs sm:inline">{now.year}</span>
                      {/* Phones: year and change sit together under the latest reading so wide values never collide. */}
                      <span className="text-ink-secondary block text-xs sm:hidden">
                        <span className="text-ink-muted">{now.year}</span> · {change(ind.column, ind.unit, year, then, now)}
                      </span>
                    </td>
                    <td className="text-ink-secondary hidden py-2.5 text-right whitespace-nowrap sm:table-cell">
                      {change(ind.column, ind.unit, year, then, now)}
                    </td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="text-ink-muted mt-3 text-xs">
        Change is in percentage points for measures already in percent. Blank years are never filled in: the reason is the one recorded in the cleaning report.
      </p>
    </article>
  );
}
