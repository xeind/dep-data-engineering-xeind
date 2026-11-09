import peersJson from "../data/peers.json";

export type PeerRow = {
  country_code: string;
  country: string;
  year: number;
  gdp_per_capita_const: number | null;
  life_expectancy: number | null;
  infant_mortality: number | null;
  gini: number | null;
  remittances: number | null;
  gdp_index_1960: number | null;
};

export const PEER_ROWS = (peersJson as { rows: PeerRow[] }).rows;

/**
 * Countries in registry order. Each keeps one colour slot whatever its rank,
 * so a country never changes colour when the ranking moves.
 */
export const COUNTRIES = [...new Map(PEER_ROWS.map((r) => [r.country_code, r.country])).entries()].map(
  ([code, name], i) => ({ code, name, color: `var(--series-${i + 1})` }),
);

export type MeasureKey = "gdp_per_capita_const" | "life_expectancy" | "infant_mortality" | "remittances";

/**
 * The measures the page ranks. Gini is left out: the five countries' Ginis
 * use different survey bases, and docs/LIMITATIONS.md rules out comparing them.
 */
export const MEASURES: { key: MeasureKey; label: string; unit: string; better: "higher" | "lower" | null; format: (v: number) => string }[] = [
  { key: "gdp_per_capita_const", label: "Income per person", unit: "GDP per capita, constant 2015 US$", better: "higher", format: (v) => `$${Math.round(v).toLocaleString("en-US")}` },
  { key: "life_expectancy", label: "Life expectancy", unit: "years at birth", better: "higher", format: (v) => v.toFixed(1) },
  { key: "infant_mortality", label: "Infant mortality", unit: "deaths per 1,000 live births", better: "lower", format: (v) => v.toFixed(1) },
  { key: "remittances", label: "Remittances", unit: "% of GDP", better: null, format: (v) => `${v.toFixed(1)}%` },
];

/** First and last year in which any country has a reading for the measure. */
export function yearSpan(key: MeasureKey): [number, number] {
  const years = PEER_ROWS.filter((r) => r[key] !== null).map((r) => r.year);
  return [Math.min(...years), Math.max(...years)];
}

/**
 * The five countries for one year, best first. A measure with no "better"
 * direction (remittances) sorts highest first. Countries with no reading
 * that year come last, in registry order.
 */
export function ranking(key: MeasureKey, year: number) {
  const measure = MEASURES.find((m) => m.key === key)!;
  const rows = COUNTRIES.map((c) => ({
    ...c,
    value: PEER_ROWS.find((r) => r.country_code === c.code && r.year === year)?.[key] ?? null,
  }));
  const measured = rows.filter((r) => r.value !== null) as (typeof rows[number] & { value: number })[];
  measured.sort((a, b) => (measure.better === "lower" ? a.value - b.value : b.value - a.value));
  return { measured, missing: rows.filter((r) => r.value === null) };
}
