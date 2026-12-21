import { useEffect, useMemo, useRef, useState } from "react";
import * as Plot from "@observablehq/plot";
import { motion } from "motion/react";
import { COUNTRIES, PEER_ROWS } from "../lib/peers";

type Point = {
  code: string;
  name: string;
  year: number;
  gdp: number;
  life: number;
};

type Props = {
  year: number;
  label: string;
};

const ALL_POINTS: Point[] = PEER_ROWS.filter(
  (r) => r.gdp_per_capita_const !== null && r.life_expectancy !== null,
)
  .map((r) => ({
    code: r.country_code,
    name: r.country,
    year: r.year,
    gdp: r.gdp_per_capita_const as number,
    life: r.life_expectancy as number,
  }))
  .sort((a, b) => a.year - b.year);

export const RACE_FIRST_YEAR = Math.min(...ALL_POINTS.map((p) => p.year));
export const RACE_LAST_YEAR = Math.max(...ALL_POINTS.map((p) => p.year));

const COLOR = Object.fromEntries(COUNTRIES.map((c) => [c.code, c.color]));

/**
 * Gapminder-style wealth × health race: constant 2015 US$ GDP per capita (log x)
 * against life expectancy at birth (y), with trails from each country's first
 * observed year up to `year`. Fixed axes keep motion honest during playback.
 */
export default function PeerRaceChart({ year, label }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const height = width ? Math.max(280, Math.min(400, width * 0.52)) : 0;
  const compact = width > 0 && width < 460;
  const marginLeft = compact ? 40 : 48;
  const marginRight = compact ? 70 : 86;
  const marginTop = 28;
  const marginBottom = 40;

  useEffect(() => {
    const observer = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const xPx = (gdp: number) =>
    marginLeft +
    ((Math.log(gdp) - Math.log(480)) / (Math.log(15000) - Math.log(480))) *
      (width - marginLeft - marginRight);
  const yPx = (life: number) =>
    marginTop + ((80 - life) / (80 - 40)) * (height - marginTop - marginBottom);

  const { trails, starts, current } = useMemo(() => {
    const upTo = ALL_POINTS.filter((p) => p.year <= year);
    const firstByCode = new Map<string, Point>();
    const lastByCode = new Map<string, Point>();
    for (const p of upTo) {
      if (!firstByCode.has(p.code)) firstByCode.set(p.code, p);
      if (p.year === year) lastByCode.set(p.code, p);
    }
    return {
      trails: upTo,
      starts: [...firstByCode.values()],
      current: [...lastByCode.values()],
    };
  }, [year]);

  // Separate only truly overlapping label clusters (connected components with
  // horizontal and vertical box overlap), centered around each cluster's mean y.
  const labelOffsets = useMemo(() => {
    const out = new Map<string, number>();
    if (!width || !height) return out;
    const placed = current.map((p) => ({ code: p.code, x: xPx(p.gdp), y: yPx(p.life) }));
    const visited = new Set<string>();
    const minGap = compact ? 12 : 15;
    const xThreshold = compact ? 52 : 76;
    const lo = marginTop + 6;
    const hi = height - marginBottom - 6;

    for (const start of placed) {
      if (visited.has(start.code)) continue;
      const cluster: typeof placed = [];
      const queue = [start];
      visited.add(start.code);
      while (queue.length) {
        const cur = queue.shift()!;
        cluster.push(cur);
        for (const other of placed) {
          if (visited.has(other.code)) continue;
          if (Math.abs(cur.x - other.x) < xThreshold && Math.abs(cur.y - other.y) < minGap) {
            visited.add(other.code);
            queue.push(other);
          }
        }
      }
      if (cluster.length < 2) continue;
      cluster.sort((a, b) => a.y - b.y);
      const mid = cluster.reduce((s, c) => s + c.y, 0) / cluster.length;
      const total = (cluster.length - 1) * minGap;
      const startY = Math.max(lo, Math.min(hi - total, mid - total / 2));
      cluster.forEach((c, idx) => {
        out.set(c.code, startY + idx * minGap - c.y);
      });
    }
    return out;
  }, [current, width, height, compact, marginLeft, marginRight]);

  const ph = current.find((p) => p.code === "PH") ?? null;

  useEffect(() => {
    if (!width) return;

    const chart = Plot.plot({
      width,
      height,
      marginLeft,
      marginRight,
      marginTop,
      marginBottom,
      style: {
        fontFamily: "var(--font-sans)",
        fontSize: "12px",
        color: "var(--ink-secondary)",
        background: "transparent",
      },
      x: {
        type: "log",
        domain: [480, 15000],
        ticks: [500, 1000, 2000, 5000, 10000],
        tickFormat: compact
          ? (v: number) => (v >= 1000 ? `$${v / 1000}k` : `$${v}`)
          : (v: number) => `$${v.toLocaleString("en-US")}`,
        grid: true,
        label: "GDP per capita, constant 2015 US$ (log scale) →",
        labelAnchor: "right",
      },
      y: {
        domain: [40, 80],
        grid: true,
        label: "↑ Life expectancy at birth, years",
        labelAnchor: "top",
      },
      marks: [
        // Faint background year stamp so the year reads from the back of a room.
        Plot.text([{ text: String(year) }], {
          text: "text",
          frameAnchor: "bottom-right",
          dx: -10,
          dy: -10,
          fontSize: Math.min(56, Math.max(32, width * 0.08)),
          fontWeight: 600,
          fill: "var(--ink)",
          fillOpacity: 0.08,
        }),
        ph
          ? Plot.ruleX([ph.gdp], { stroke: COLOR.PH, strokeOpacity: 0.25, strokeDasharray: "2 3" })
          : null,
        ph
          ? Plot.ruleY([ph.life], { stroke: COLOR.PH, strokeOpacity: 0.25, strokeDasharray: "2 3" })
          : null,
        Plot.line(trails, {
          x: "gdp",
          y: "life",
          z: "code",
          stroke: (d: Point) => COLOR[d.code],
          strokeWidth: (d: Point) => (d.code === "PH" ? 2.75 : 1.5),
          strokeOpacity: (d: Point) => (d.code === "PH" ? 0.9 : 0.45),
        }),
        Plot.dot(starts, {
          x: "gdp",
          y: "life",
          r: 3,
          fill: "var(--paper)",
          stroke: (d: Point) => COLOR[d.code],
          strokeWidth: 1.5,
        }),
      ],
    });
    box.current!.replaceChildren(chart);
    return () => chart.remove();
  }, [width, height, year, trails, starts, ph, compact, marginLeft, marginRight]);

  return (
    <div className="relative">
      <div ref={box} role="img" aria-label={label} />
      {width > 0 && (
        <svg
          className="pointer-events-none absolute inset-0 overflow-visible"
          width={width}
          height={height}
          aria-hidden
        >
          {current.map((p) => {
            const labelDy = labelOffsets.get(p.code) ?? 0;
            return (
              <motion.g
                key={p.code}
                initial={{ x: xPx(p.gdp), y: yPx(p.life) }}
                animate={{ x: xPx(p.gdp), y: yPx(p.life) }}
                transition={{ type: "spring", stiffness: 260, damping: 28, mass: 0.8 }}
              >
                {Math.abs(labelDy) > 4 && (
                  <line
                    x1={0}
                    y1={0}
                    x2={10}
                    y2={labelDy}
                    stroke="var(--rule)"
                    strokeWidth={1}
                  />
                )}
                <circle
                  r={p.code === "PH" ? 7.5 : 5.5}
                  fill={COLOR[p.code]}
                  stroke="var(--paper)"
                  strokeWidth={2}
                />
                <text
                  x={10}
                  y={labelDy}
                  textAnchor="start"
                  dy="0.35em"
                  fill="var(--ink)"
                  fontSize={compact ? 11 : 12}
                  fontWeight={p.code === "PH" ? 700 : 400}
                  stroke="var(--paper)"
                  strokeWidth={4}
                  paintOrder="stroke"
                >
                  {p.name}
                </text>
              </motion.g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
