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

/** A labelled turning point. `chart` is "kpi:<id>" or "peers:<measure>". */
export type Annotation = {
  chart: string;
  kind: "point" | "span" | "break";
  year: number;
  end: number | null;
  label: string;
  /** The peer country a point sits on; null on single-series charts. */
  series: string | null;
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

export type YearEvent = {
  year: number;
  date: string | null;
  scope: "ph" | "global" | "price";
  tag: "economy" | "politics" | "disaster" | "conflict" | "health" | "everyday";
  text: string;
  source: string;
  url: string;
  anchors: string[];
};
