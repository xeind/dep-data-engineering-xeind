// Shapes of the JSON that scripts/export_dashboard_data.py writes here.

export type Direction = "better" | "worse" | "flat";
export type Verdict = "improved" | "worsened" | "mixed";

export type KpiWindow = {
  start: number;
  start_value: number;
  end: number;
  end_value: number;
  change: number;
  change_pct: number;
  annual_pct: number;
};

export type Kpi = {
  id: string;
  kpi: string;
  tier: string;
  column: string;
  source: string;
  better: "higher" | "lower";
  unit: string;
  formula: string;
  limits: string;
  since: number | null;
  long_run: KpiWindow;
  recent: KpiWindow;
  long_direction: Direction;
  recent_direction: Direction;
  verdict: Verdict;
  series: { year: number; value: number }[];
};
