import wageRiceJson from "../data/wage_rice.json";
import { valueIn, YEARS } from "./indicators";

/**
 * Birth cohorts, as notebooks/segmentation.ipynb section 2 defines them.
 *
 * The window runs from the birth year to the year the cohort turns 20: 21
 * annual readings. A window that would pass the last year of data stops
 * there. A missing reading stays missing; nothing is imputed.
 */

export const WINDOW_AGE = 20;
export const FIRST_YEAR = YEARS[0];
export const LAST_YEAR = YEARS[YEARS.length - 1];
/** The four cohorts the notebook draws. */
export const REFERENCE_COHORTS = [1960, 1975, 1990, 2005];

const RICE = new Map((wageRiceJson as { rows: { year: number; rice_kg_per_day_wage: number | null }[] }).rows
  .map((r) => [r.year, r.rice_kg_per_day_wage]));
export const RICE_FIRST_YEAR = Math.min(...RICE.keys());

export const riceIn = (year: number) => RICE.get(year) ?? null;

export type Cohort = {
  born: number;
  endYear: number;
  endAge: number;
  gdpBirth: number | null;
  gdpEnd: number | null;
  gdpChangePct: number | null;
  /** Years GDP per capita fell, ages 1 to the end of the window. */
  shrinkYears: number;
  growthReadings: number;
  /** Mean annual inflation, ages 1 to the end of the window. */
  inflationMean: number | null;
  /** What ₱100 of goods in the birth year cost at the end of the window. */
  pesosFor100: number | null;
};

const ratio = (end: number | null, start: number | null) =>
  end === null || start === null || start === 0 ? null : end / start;

export function cohort(born: number): Cohort {
  const endYear = Math.min(born + WINDOW_AGE, LAST_YEAR);
  const endAge = endYear - born;
  const window = Array.from({ length: endAge + 1 }, (_, i) => born + i);

  const gdpBirth = valueIn("gdp_per_capita_const", born);
  const gdpEnd = valueIn("gdp_per_capita_const", endYear);
  const gdpRatio = endAge > 0 ? ratio(gdpEnd, gdpBirth) : null;
  const priceRatio = endAge > 0 ? ratio(valueIn("cpi_index_2024", endYear), valueIn("cpi_index_2024", born)) : null;

  // Growth and inflation in the birth year measure the change from the year
  // before birth, so the notebook counts ages 1 to 20 only.
  const inflation = window.slice(1).map((y) => valueIn("inflation", y)).filter((v): v is number => v !== null);
  const growth = window.slice(1).map((y) => valueIn("gdp_growth_pct", y)).filter((v): v is number => v !== null);

  return {
    born,
    endYear,
    endAge,
    gdpBirth,
    gdpEnd,
    gdpChangePct: gdpRatio === null ? null : (gdpRatio - 1) * 100,
    shrinkYears: growth.filter((v) => v < 0).length,
    growthReadings: growth.length,
    inflationMean: inflation.length ? inflation.reduce((a, b) => a + b, 0) / inflation.length : null,
    pesosFor100: priceRatio === null ? null : priceRatio * 100,
  };
}

/** GDP per capita with the birth year = 100, at each age the data covers. */
export function incomePath(born: number) {
  const base = valueIn("gdp_per_capita_const", born);
  const out: { born: number; age: number; year: number; index: number }[] = [];
  for (let year = born; year <= Math.min(born + WINDOW_AGE, LAST_YEAR); year++) {
    const r = ratio(valueIn("gdp_per_capita_const", year), base);
    if (r !== null) out.push({ born, age: year - born, year, index: r * 100 });
  }
  return out;
}
