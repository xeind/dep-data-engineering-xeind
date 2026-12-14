import { useEffect, useRef, useState } from "react";
import * as Plot from "@observablehq/plot";
import { FIRST_YEAR, LAST_YEAR } from "../pages";
import type { Annotation } from "../data/types";

type Point = { year: number; value: number };

type Props = {
  series: Point[];
  since: number | null;
  /** First year of the recent window the verdict compares. */
  recentStart: number;
  annotations: Annotation[];
  selected: Point;
  onSelect: (point: Point) => void;
  format: (value: number) => string;
  label: string;
};

/**
 * Turning points are numbered in year order and explained in a key under the
 * chart, like footnotes in a yearbook table. Text labels inside the plot
 * collided with the line and with each other on phones.
 */
export function numbered(annotations: Annotation[]) {
  return [...annotations]
    .sort((a, b) => a.year - b.year)
    .map((a, i) => ({ ...a, n: i + 1 }));
}

const NUMERAL = {
  fill: "var(--ink)",
  fontSize: 11,
  fontWeight: 600,
  stroke: "var(--paper)",
  strokeWidth: 4,
} as const;

function annotationMarks(annotations: Annotation[], series: Point[]) {
  const value = new Map(series.map((p) => [p.year, p.value]));
  const all = numbered(annotations);
  const spans = all.filter((a) => a.kind === "span");
  const breaks = all.filter((a) => a.kind === "break");
  const points = all
    .filter((a) => a.kind === "point" && value.has(a.year))
    .map((a) => {
      const v = value.get(a.year)!;
      // A dip gets its numeral below, so it does not sit on the line.
      const dip =
        v < (value.get(a.year - 1) ?? Infinity) &&
        v < (value.get(a.year + 1) ?? Infinity);
      return { ...a, value: v, dip };
    });
  return [
    Plot.rect(spans, {
      x1: "year",
      x2: "end",
      fill: "var(--accent)",
      fillOpacity: 0.08,
    }),
    Plot.ruleX(breaks, {
      x: "year",
      stroke: "var(--ink-muted)",
      strokeDasharray: "4 3",
    }),
    Plot.text(
      [
        ...spans.map((a) => ({ ...a, x: (a.year + a.end!) / 2 })),
        ...breaks.map((a) => ({ ...a, x: a.year })),
      ],
      { x: "x", text: "n", frameAnchor: "top", dy: -14, ...NUMERAL },
    ),
    Plot.dot(points, {
      x: "year",
      y: "value",
      r: 3.5,
      fill: "var(--paper)",
      stroke: "var(--ink)",
      strokeWidth: 1.5,
    }),
    Plot.text(
      points.filter((p) => !p.dip),
      { x: "year", y: "value", text: "n", dy: -12, ...NUMERAL },
    ),
    Plot.text(
      points.filter((p) => p.dip),
      { x: "year", y: "value", text: "n", dy: 13, ...NUMERAL },
    ),
  ];
}

// One KPI over the whole 1960–2025 axis. The pointer or the arrow keys move
// the selected reading; the page shows it beside the chart and in the table.
export default function KpiChart({
  series,
  since,
  recentStart,
  annotations,
  selected,
  onSelect,
  format,
  label,
}: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const scale = useRef<{ invert: (v: number) => number } | null>(null);

  useEffect(() => {
    const el = box.current!;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.floor(entry.contentRect.width)),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!width) return;
    const before = since ? series.filter((p) => p.year < since) : [];
    const main = since ? series.filter((p) => p.year >= since) : series;
    // Survey measures (Gini) have a few readings years apart: dots only, so no
    // line suggests values between surveys. Hollow dots are the earlier basis.
    const sparse = series.length < 20;
    const last = series[series.length - 1].year;
    const chart = Plot.plot({
      width,
      height: Math.max(240, Math.min(360, width * 0.44)),
      marginLeft: 56,
      marginRight: 16,
      marginTop: 30,
      style: {
        fontFamily: "var(--font-sans)",
        fontSize: "12px",
        color: "var(--ink-secondary)",
        background: "transparent",
      },
      x: { domain: [FIRST_YEAR, LAST_YEAR], tickFormat: "d", label: null },
      y: { zero: true, grid: true, label: null, tickFormat: format },
      marks: [
        Plot.rect([{ x1: recentStart, x2: last }], {
          x1: "x1",
          x2: "x2",
          fill: "var(--ink)",
          fillOpacity: 0.05,
        }),
        Plot.ruleY([0], { stroke: "var(--rule)" }),
        sparse
          ? Plot.dot(before, {
              x: "year",
              y: "value",
              r: 3,
              fill: "var(--paper)",
              stroke: "var(--ink-muted)",
              strokeWidth: 1.5,
            })
          : before.length > 1
            ? Plot.line(before, {
                x: "year",
                y: "value",
                stroke: "var(--ink-muted)",
                strokeWidth: 1.5,
                strokeDasharray: "3 3",
              })
            : null,
        sparse
          ? Plot.dot(main, { x: "year", y: "value", r: 3, fill: "var(--ink)" })
          : Plot.line(main, {
              x: "year",
              y: "value",
              stroke: "var(--ink)",
              strokeWidth: 2,
              curve: "linear",
            }),
        ...annotationMarks(annotations, series),
        Plot.ruleX([selected.year], {
          stroke: "var(--accent)",
          strokeWidth: 1,
        }),
        Plot.dot([selected], {
          x: "year",
          y: "value",
          r: 4.5,
          fill: "var(--paper)",
          stroke: "var(--accent)",
          strokeWidth: 2,
        }),
      ],
    });
    scale.current = chart.scale("x") as { invert: (v: number) => number };
    box.current!.replaceChildren(chart);
    return () => chart.remove();
  }, [width, series, since, recentStart, annotations, selected, format]);

  function nearest(year: number) {
    let best = series[0];
    for (const p of series)
      if (Math.abs(p.year - year) < Math.abs(best.year - year)) best = p;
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
    else if (event.key === "ArrowRight" && i < series.length - 1)
      onSelect(series[i + 1]);
    else return;
    event.preventDefault();
  }

  const last = series[series.length - 1].year;
  return (
    <figure>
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
      <figcaption className="text-ink-secondary mt-3 text-xs">
        <ol className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
          <li className="flex gap-2">
            <span
              aria-hidden="true"
              className="bg-ink/10 mt-0.5 inline-block h-3 w-3 shrink-0"
            />
            <span>
              <span className="tabular-nums">
                {recentStart}–{last}
              </span>
              : the recent window the verdict compares
            </span>
          </li>
          {numbered(annotations).map((a) => (
            <li key={a.n} className="flex gap-2">
              <span className="text-ink w-3 shrink-0 text-center font-semibold tabular-nums">
                {a.n}
              </span>
              <span>
                <span className="tabular-nums">
                  {a.year}
                  {a.end ? `–${a.end}` : ""}
                </span>
                : {a.label}
              </span>
            </li>
          ))}
        </ol>
      </figcaption>
    </figure>
  );
}
