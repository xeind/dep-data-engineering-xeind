import { useEffect, useRef, useState } from "react";
import * as Plot from "@observablehq/plot";
import { FIRST_YEAR, LAST_YEAR } from "../pages";

type Point = { year: number; value: number };

type Props = {
  series: Point[];
  since: number | null;
  selected: Point;
  onSelect: (point: Point) => void;
  format: (value: number) => string;
  label: string;
};

// One KPI over the whole 1960–2025 axis. The pointer or the arrow keys move
// the selected reading; the page shows it beside the chart and in the table.
export default function KpiChart({ series, since, selected, onSelect, format, label }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const scale = useRef<{ invert: (v: number) => number } | null>(null);

  useEffect(() => {
    const el = box.current!;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!width) return;
    const before = since ? series.filter((p) => p.year < since) : [];
    const main = since ? series.filter((p) => p.year >= since) : series;
    const chart = Plot.plot({
      width,
      height: Math.max(220, Math.min(340, width * 0.42)),
      marginLeft: 56,
      marginRight: 16,
      style: { fontFamily: "var(--font-sans)", fontSize: "12px", color: "var(--ink-secondary)", background: "transparent" },
      x: { domain: [FIRST_YEAR, LAST_YEAR], tickFormat: "d", label: null },
      y: { zero: true, grid: true, label: null, tickFormat: format },
      marks: [
        Plot.ruleY([0], { stroke: "var(--rule)" }),
        before.length > 1 ? Plot.line(before, { x: "year", y: "value", stroke: "var(--ink-muted)", strokeWidth: 1.5, strokeDasharray: "3 3" }) : null,
        Plot.line(main, { x: "year", y: "value", stroke: "var(--ink)", strokeWidth: 2, curve: "linear" }),
        series.length < 20 ? Plot.dot(series, { x: "year", y: "value", r: 2.5, fill: "var(--ink)" }) : null,
        Plot.ruleX([selected.year], { stroke: "var(--accent)", strokeWidth: 1 }),
        Plot.dot([selected], { x: "year", y: "value", r: 4.5, fill: "var(--paper)", stroke: "var(--accent)", strokeWidth: 2 }),
      ],
    });
    scale.current = chart.scale("x") as { invert: (v: number) => number };
    box.current!.replaceChildren(chart);
    return () => chart.remove();
  }, [width, series, since, selected, format]);

  function nearest(year: number) {
    let best = series[0];
    for (const p of series) if (Math.abs(p.year - year) < Math.abs(best.year - year)) best = p;
    return best;
  }

  function onPointer(event: React.PointerEvent<HTMLDivElement>) {
    if (!scale.current) return;
    const left = box.current!.getBoundingClientRect().left;
    onSelect(nearest(scale.current.invert(event.clientX - left)));
  }

  function onKey(event: React.KeyboardEvent<HTMLDivElement>) {
    const i = series.findIndex((p) => p.year === selected.year);
    if (event.key === "ArrowLeft" && i > 0) onSelect(series[i - 1]);
    else if (event.key === "ArrowRight" && i < series.length - 1) onSelect(series[i + 1]);
    else return;
    event.preventDefault();
  }

  return (
    <div
      ref={box}
      role="slider"
      tabIndex={0}
      aria-label={`${label}. Use the left and right arrow keys to move between years.`}
      aria-valuemin={series[0].year}
      aria-valuemax={series[series.length - 1].year}
      aria-valuenow={selected.year}
      aria-valuetext={`${selected.year}: ${format(selected.value)}`}
      className="cursor-crosshair touch-none select-none"
      onPointerMove={onPointer}
      onPointerDown={onPointer}
      onKeyDown={onKey}
    />
  );
}
