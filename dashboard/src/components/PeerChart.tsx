import { useEffect, useRef, useState } from "react";
import * as Plot from "@observablehq/plot";
import { COUNTRIES, PEER_ROWS, type MeasureKey } from "../lib/peers";
import type { Annotation } from "../data/types";
import { NUMERAL, numbered } from "./ChartKey";

type Props = {
  measure: MeasureKey;
  year: number;
  format: (v: number) => string;
  label: string;
  /** Axis title, with the scale named when it is logarithmic. */
  unit: string;
  log: boolean;
  annotations: Annotation[];
};

// All five countries over time. Colours come from the fixed country slots;
// every line is labelled at its end, so identity never rests on colour.
export default function PeerChart({ measure, year, format, label, unit, log, annotations }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const observer = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!width) return;
    const rows = PEER_ROWS.filter((r) => r[measure] !== null).map((r) => ({ code: r.country_code, name: r.country, year: r.year, value: r[measure] as number }));
    const last = COUNTRIES.map((c) => rows.filter((r) => r.code === c.code).at(-1)).filter((r) => r !== undefined);
    const color = Object.fromEntries(COUNTRIES.map((c) => [c.code, c.color]));
    const height = Math.max(240, Math.min(360, width * 0.42));

    // End labels that sit closer than one text line apart collide. Spread
    // them from the bottom up, each as near its line's end as spacing allows.
    // The spacing is worked out on the axis as drawn, so in log10 on a log scale.
    const t = log ? Math.log10 : (v: number) => v;
    const untransform = log ? (v: number) => 10 ** v : (v: number) => v;
    const values = rows.map((r) => r.value);
    const low = log ? Math.min(...values) : 0;
    const gap = ((t(Math.max(...values)) - t(low)) * 16) / (height - 70); // about 16 px
    const labels = [...last].sort((a, b) => a.value - b.value).map((d) => ({ ...d, labelY: t(d.value) }));
    for (let i = 1; i < labels.length; i++) {
      labels[i].labelY = Math.max(labels[i].labelY, labels[i - 1].labelY + gap);
    }
    for (const d of labels) d.labelY = untransform(d.labelY);

    // Each marker sits on the line of the country it names.
    const valueOf = (country: string | null, y: number) =>
      rows.find((r) => r.name === country && r.year === y)?.value;
    const points = numbered(annotations)
      .map((a) => ({ ...a, value: valueOf(a.series, a.year) }))
      .filter((a) => a.value !== undefined);

    const chart = Plot.plot({
      width,
      height,
      marginLeft: 56,
      marginRight: 84,
      marginTop: 30,
      style: { fontFamily: "var(--font-sans)", fontSize: "12px", color: "var(--ink-secondary)", background: "transparent" },
      x: { domain: [1960, 2025], tickFormat: "d", label: null },
      y: log
        ? // Padding below the lowest reading lifts the lowest tick clear of the year axis.
          { type: "log", domain: [Math.min(...values) * 0.8, Math.max(...values) * 1.1], grid: true, label: unit, tickFormat: format, ticks: [500, 1000, 2000, 5000, 10000] }
        : { zero: true, grid: true, label: unit, tickFormat: format },
      marks: [
        Plot.ruleX([year], { stroke: "var(--ink-muted)", strokeDasharray: "2 3" }),
        Plot.line(rows, { x: "year", y: "value", z: "code", stroke: (d) => color[d.code], strokeWidth: (d) => (d.code === "PH" ? 3 : 1.75) }),
        // fontWeight is a constant in Plot, not a channel: two marks.
        Plot.text(labels.filter((d) => d.code !== "PH"), { x: "year", y: "labelY", text: "name", dx: 6, textAnchor: "start", fill: "var(--ink)" }),
        Plot.text(labels.filter((d) => d.code === "PH"), { x: "year", y: "labelY", text: "name", dx: 6, textAnchor: "start", fill: "var(--ink)", fontWeight: 700 }),
        Plot.dot(points, { x: "year", y: "value", r: 3.5, fill: "var(--paper)", stroke: "var(--ink)", strokeWidth: 1.5 }),
        Plot.text(points, { x: "year", y: "value", text: "n", dy: -12, ...NUMERAL }),
      ],
    });
    box.current!.replaceChildren(chart);
    return () => chart.remove();
  }, [width, measure, year, format, unit, log, annotations]);

  return <div ref={box} role="img" aria-label={label} />;
}
