import type { Kpi, Verdict } from "../data/types";

const MINUS = "−"; // a true minus sign, the width of a plus sign

function signed(n: number, digits: number) {
  const text = Math.abs(n).toFixed(digits);
  return n > 0 ? `+${text}` : n < 0 ? `${MINUS}${text}` : text;
}

/** One KPI value in its own unit, as the yearbook prints it. */
export function formatValue(kpi: Kpi, value: number) {
  if (kpi.id === "gdp") return `$${Math.round(value).toLocaleString("en-US")}`;
  if (kpi.unit === "% of GDP") return `${value.toFixed(1)}%`;
  if (kpi.id === "rice") return `${value.toFixed(1)} kg`;
  return value.toFixed(1);
}

/**
 * The change from first to latest reading. Shares of GDP change in
 * percentage points; a value that more than doubled reads as a multiple;
 * everything else as a percent.
 */
export function formatChange(kpi: Kpi) {
  const { start_value: a, end_value: b } = kpi.long_run;
  if (kpi.unit === "% of GDP") return `${signed(b - a, 1)} pts`;
  if (b / a >= 2) return `×${(b / a).toFixed(1)}`;
  return `${signed((b / a - 1) * 100, 0)}%`;
}

export const VERDICT_LABEL: Record<Verdict, { glyph: string; word: string }> = {
  improved: { glyph: "▲", word: "Improved" },
  mixed: { glyph: "–", word: "Mixed" },
  worsened: { glyph: "▼", word: "Worsened" },
};
