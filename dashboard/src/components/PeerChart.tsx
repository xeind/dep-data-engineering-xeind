import { useEffect, useRef, useState } from "react";
import * as Plot from "@observablehq/plot";
import { COUNTRIES, PEER_ROWS, type MeasureKey } from "../lib/peers";
import { spreadPositions } from "../lib/labels";
import type { Annotation } from "../data/types";
import { NUMERAL, numbered } from "./ChartKey";

type Props = {
  measure: MeasureKey;
  year: number;
  onSelectYear?: (year: number) => void;
  format: (v: number) => string;
  label: string;
  /** Axis title, with the scale named when it is logarithmic. */
  unit: string;
  log: boolean;
  annotations: Annotation[];
};

// All five countries over time. Colours come from the fixed country slots;
// every line is labelled at its end with collision avoidance and leader ticks,
// so identity never rests on colour.
export default function PeerChart({ measure, year, onSelectYear, format, label, unit, log, annotations }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const scale = useRef<{ invert: (v: number) => number } | null>(null);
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
    const activeRows = rows.filter((r) => r.year === year);
    const color = Object.fromEntries(COUNTRIES.map((c) => [c.code, c.color]));
    const height = Math.max(250, Math.min(360, width * 0.44));
    const compact = width < 460;

    // Two-pass label relaxation in axis coordinates (log10 on a log scale),
    // clamped inside the plot's y-range so labels never drift off the roof.
    const t = log ? Math.log10 : (v: number) => v;
    const untransform = log ? (v: number) => 10 ** v : (v: number) => v;
    const values = rows.map((r) => r.value);
    const yLo = log ? Math.min(...values) * 0.8 : 0;
    const yHi = log ? Math.max(...values) * 1.12 : Math.max(...values) * 1.1;
    const tLo = t(yLo);
    const tHi = t(yHi);
    const plotHeight = Math.max(120, height - 70);
    const gap = ((tHi - tLo) * 15) / plotHeight;
    const adjusted = spreadPositions(
      last.map((d) => ({ id: d.code, y: t(d.value) })),
      gap,
      tLo + gap * 0.2,
      tHi - gap * 0.2,
    );
    const labels = last.map((d) => {
      const targetT = adjusted.get(d.code) ?? t(d.value);
      const shiftedPx = (Math.abs(targetT - t(d.value)) / (tHi - tLo)) * plotHeight;
      return { ...d, labelY: untransform(targetT), shifted: shiftedPx > 4 };
    });

    // Each marker sits on the line of the country it names.
    const valueOf = (country: string | null, y: number) =>
      rows.find((r) => r.name === country && r.year === y)?.value;
    const points = numbered(annotations)
      .map((a) => ({ ...a, value: valueOf(a.series, a.year) }))
      .filter((a) => a.value !== undefined);

    const chart = Plot.plot({
      width,
      height,
      marginLeft: compact ? 48 : 56,
      marginRight: compact ? 76 : 90,
      marginTop: 32,
      style: { fontFamily: "var(--font-sans)", fontSize: "12px", color: "var(--ink-secondary)", background: "transparent" },
      x: { domain: [1960, 2025], tickFormat: "d", label: null },
      y: log
        ? {
            type: "log",
            domain: [yLo, yHi],
            grid: true,
            label: unit,
            tickFormat: compact ? (v: number) => (v >= 1000 ? `$${v / 1000}k` : `$${v}`) : format,
            ticks: [500, 1000, 2000, 5000, 10000],
          }
        : { domain: [0, yHi], nice: true, grid: true, label: unit, tickFormat: format },
      marks: [
        Plot.ruleX([year], { stroke: "var(--accent)", strokeWidth: 1, strokeOpacity: 0.55, strokeDasharray: "2 3" }),
        Plot.line(rows, { x: "year", y: "value", z: "code", stroke: (d) => color[d.code], strokeWidth: (d) => (d.code === "PH" ? 3 : 1.75) }),
        Plot.dot(last, { x: "year", y: "value", r: (d) => (d.code === "PH" ? 3.5 : 2.5), fill: (d) => color[d.code] }),
        Plot.dot(activeRows, {
          x: "year",
          y: "value",
          r: (d) => (d.code === "PH" ? 4.5 : 3.2),
          fill: "var(--paper)",
          stroke: (d) => color[d.code],
          strokeWidth: 2,
        }),
        Plot.link(
          labels.filter((d) => d.shifted),
          {
            x1: "year",
            y1: "value",
            x2: (d) => d.year + 1.8,
            y2: "labelY",
            stroke: "var(--rule)",
            strokeWidth: 1,
          },
        ),
        // fontWeight is a constant in Plot, not a channel: two marks.
        Plot.text(labels.filter((d) => d.code !== "PH"), {
          x: (d) => d.year + (d.shifted ? 2.2 : 0.8),
          y: "labelY",
          text: "name",
          dx: 4,
          textAnchor: "start",
          fill: "var(--ink)",
          fontSize: compact ? 11 : 12,
        }),
        Plot.text(labels.filter((d) => d.code === "PH"), {
          x: (d) => d.year + (d.shifted ? 2.2 : 0.8),
          y: "labelY",
          text: "name",
          dx: 4,
          textAnchor: "start",
          fill: "var(--ink)",
          fontSize: compact ? 11 : 12,
          fontWeight: 700,
        }),
        Plot.dot(points, { x: "year", y: "value", r: 3.5, fill: "var(--paper)", stroke: "var(--ink)", strokeWidth: 1.5 }),
        Plot.text(points, { x: "year", y: "value", text: "n", dy: -12, ...NUMERAL }),
      ],
    });
    scale.current = chart.scale("x") as { invert: (v: number) => number };
    box.current!.replaceChildren(chart);
    return () => chart.remove();
  }, [width, measure, year, format, unit, log, annotations]);

  function onPointer(event: React.PointerEvent<HTMLDivElement>) {
    if (!onSelectYear || !scale.current) return;
    const left = box.current!.getBoundingClientRect().left;
    const raw = Math.round(scale.current.invert(event.clientX - left));
    onSelectYear(Math.min(2025, Math.max(1960, raw)));
  }

  return (
    <div
      ref={box}
      role="img"
      aria-label={label}
      className={onSelectYear ? "cursor-crosshair touch-pan-y select-none" : undefined}
      onPointerMove={(e) => { if (e.buttons === 1) onPointer(e); }}
      onPointerDown={onPointer}
    />
  );
}
