import indicatorsJson from "../data/indicators.json";
import peersJson from "../data/peers.json";
import wageRiceJson from "../data/wage_rice.json";

export type Cell = string | number | null;
export type Row = Record<string, Cell>;

export type Dataset = {
  id: string;
  title: string;
  file: string; // the processed CSV, served from public/data/
  note: string;
  rows: Row[];
  columns: string[];
};

// indicators.json stores one array per column; turn it back into rows.
function indicatorRows(): Row[] {
  const t = indicatorsJson as unknown as { years: number[] } & Record<string, Cell[]>;
  const columns = Object.keys(t).filter((k) => k !== "meta" && k !== "years");
  return t.years.map((year, i) => Object.fromEntries([["year", year], ...columns.map((c) => [c, t[c][i] ?? null])]));
}

function withColumns(id: string, title: string, file: string, note: string, rows: Row[]): Dataset {
  return { id, title, file, note, rows, columns: Object.keys(rows[0]) };
}

export const DATASETS: Dataset[] = [
  withColumns("indicators", "Philippine indicators", "indicators.csv",
    "One row per year, 1960–2025: 16 World Bank series and 5 derived columns.", indicatorRows()),
  withColumns("peers", "Five neighbours", "peers.csv",
    "One row per country per year: the Philippines, Thailand, Viet Nam, Indonesia, Malaysia.",
    (peersJson as { rows: Row[] }).rows),
  withColumns("wage_rice", "Wage and rice", "wage_rice.csv",
    "One row per year, 1990–2025: NCR minimum wage, rice price, kilos per day’s wage.",
    (wageRiceJson as { rows: Row[] }).rows),
];
