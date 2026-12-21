import { useState } from "react";
import { FIRST_YEAR, LAST_YEAR } from "../pages";

type Point = { year: number; value: number };

type Props = {
  series: Point[];
  format: (value: number) => string;
  /** Readings before this year are drawn faded: a different, non-comparable basis. */
  since?: number | null;
  /** Optional shared year from a parent scrubber (draws a synced vertical rule). */
  activeYear?: number | null;
  onHoverYear?: (year: number | null) => void;
  label: string;
};

const W = 132;
const H = 32;
const PAD = 4;

// Every sparkline shares the 1960–2025 axis, so years line up row to row.
const x = (year: number) => PAD + ((year - FIRST_YEAR) / (LAST_YEAR - FIRST_YEAR)) * (W - 2 * PAD);

export default function Sparkline({ series, format, since, activeYear, onHoverYear, label }: Props) {
  const [hover, setHover] = useState<Point | null>(null);
  const values = series.map((p) => p.value);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const y = (v: number) => H - PAD - ((v - lo) / (hi - lo || 1)) * (H - 2 * PAD);
  const path = (points: Point[]) => points.map((p, i) => `${i ? "L" : "M"}${x(p.year).toFixed(1)},${y(p.value).toFixed(1)}`).join("");

  const before = since ? series.filter((p) => p.year < since) : [];
  const main = since ? series.filter((p) => p.year >= since) : series;
  const sparse = series.length < 20;
  const first = main[0];
  const last = main[main.length - 1];
  const syncedPoint = activeYear != null ? series.find((p) => p.year === activeYear) ?? null : null;
  const active = hover ?? syncedPoint;

  function onMove(event: React.PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const year = FIRST_YEAR + ((event.clientX - box.left) / box.width * W - PAD) / (W - 2 * PAD) * (LAST_YEAR - FIRST_YEAR);
    let nearest = series[0];
    for (const p of series) if (Math.abs(p.year - year) < Math.abs(nearest.year - year)) nearest = p;
    setHover(nearest);
    onHoverYear?.(nearest.year);
  }

  return (
    <span className="relative inline-block align-middle">
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={label}
        className="block cursor-crosshair overflow-visible"
        onPointerMove={onMove}
        onPointerLeave={() => {
          setHover(null);
          onHoverYear?.(null);
        }}
      >
        {sparse ? (
          <>
            {since != null && before.length > 0 && (
              <line x1={x(since) - 2} x2={x(since) - 2} y1={2} y2={H - 2} stroke="var(--rule)" strokeDasharray="1.5 2" />
            )}
            {before.map((p) => (
              <circle key={p.year} cx={x(p.year)} cy={y(p.value)} r={2} fill="var(--paper)" stroke="var(--ink-muted)" strokeWidth={1.2} />
            ))}
            {main.map((p) => (
              <circle key={p.year} cx={x(p.year)} cy={y(p.value)} r={2} fill={p.year === last.year ? "var(--accent)" : "var(--ink)"} />
            ))}
          </>
        ) : (
          <>
            {before.length > 1 && (
              <path d={path(before)} fill="none" stroke="var(--ink-muted)" strokeWidth={1.5} strokeDasharray="2 2" />
            )}
            <path d={path(main)} fill="none" stroke="var(--ink)" strokeWidth={1.5} strokeLinejoin="round" />
            <circle cx={x(first.year)} cy={y(first.value)} r={2.5} fill="var(--ink)" />
            <circle cx={x(last.year)} cy={y(last.value)} r={2.5} fill="var(--accent)" />
          </>
        )}
        {activeYear != null && !active && (
          <line x1={x(activeYear)} x2={x(activeYear)} y1={0} y2={H} stroke="var(--rule)" strokeDasharray="2 2" />
        )}
        {active && (
          <>
            <line x1={x(active.year)} x2={x(active.year)} y1={0} y2={H} stroke="var(--accent)" strokeOpacity={0.6} />
            <circle cx={x(active.year)} cy={y(active.value)} r={3} fill="var(--paper-raised)" stroke="var(--accent)" strokeWidth={1.5} />
          </>
        )}
      </svg>
      {hover && (
        <span
          className="bg-ink text-paper pointer-events-none absolute bottom-full mb-1 -translate-x-1/2 rounded px-1.5 py-0.5 text-xs whitespace-nowrap"
          style={{ left: x(hover.year) }}
        >
          {hover.year}: {format(hover.value)}
        </span>
      )}
    </span>
  );
}
