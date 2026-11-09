import indicatorsJson from "../data/indicators.json";
import cleaningJson from "../data/cleaning-report.json";

// indicators.json: one array per column, aligned with `years`; null = not measured.
type IndicatorTable = {
  meta: { columns: Record<string, { label: string; unit: string }>; source: string };
  years: number[];
} & Record<string, (number | null)[]>;

const TABLE = indicatorsJson as unknown as IndicatorTable;
const GAPS = (cleaningJson as { per_column: Record<string, { reason?: string }> }).per_column;

export const YEARS = TABLE.years;

export type Indicator = { column: string; label: string; unit: string };

/** The 16 World Bank series, in registry order. Derived columns are left out. */
export const INDICATORS: Indicator[] = Object.entries(TABLE.meta.columns).map(([column, m]) => ({
  column,
  label: m.label,
  unit: m.unit,
}));

export function valueIn(column: string, year: number): number | null {
  return TABLE[column][YEARS.indexOf(year)] ?? null;
}

/** The latest year the column has a value, with that value. */
export function latest(column: string): { year: number; value: number } {
  const values = TABLE[column];
  for (let i = values.length - 1; i >= 0; i--) {
    const v = values[i];
    if (v !== null) return { year: YEARS[i], value: v };
  }
  throw new Error(`${column} has no values`);
}

export function gapReason(column: string): string {
  return GAPS[column]?.reason ?? "Not measured that year.";
}

export function formatByUnit(unit: string, value: number): string {
  if (unit.startsWith("US$")) return `$${Math.round(value).toLocaleString("en-US")}`;
  if (unit === "people") return `${(value / 1e6).toFixed(1)} million`;
  if (unit.startsWith("%")) return `${value.toFixed(1)}%`;
  return value.toFixed(1);
}

const MINUS = "−";

/** Change from `then` to `now`: points for percentages, a multiple past ×2, else percent. */
export function formatChangeByUnit(unit: string, then: number, now: number): string {
  const sign = (n: number) => (n > 0 ? "+" : n < 0 ? MINUS : "");
  if (unit.startsWith("%")) return `${sign(now - then)}${Math.abs(now - then).toFixed(1)} pts`;
  if (then > 0 && now / then >= 2) return `×${(now / then).toFixed(1)}`;
  const p = then === 0 ? 0 : (now / then - 1) * 100;
  return `${sign(p)}${Math.abs(p).toFixed(0)}%`;
}
