import { useEffect, useMemo, useRef, useState } from "react";
import * as Plot from "@observablehq/plot";
import { incomePath, REFERENCE_COHORTS, WINDOW_AGE } from "../lib/cohort";
import { spreadPositions } from "../lib/labels";

const MINUS = "−";

function signedDelta(index: number) {
  const d = index - 100;
  if (Math.abs(d) < 0.05) return "birth year";
  return `${d > 0 ? "+" : MINUS}${Math.abs(d).toFixed(1)}% vs birth`;
}

// Income per person from birth to age 20, birth year = 100. The reader's
// cohort in the accent; the notebook's four reference cohorts faint behind,
// each labelled at its end so identity never rests on colour.
export default function CohortChart({ born }: { born: number }) {
  const box = useRef<HTMLDivElement>(null);
  const scale = useRef<{ invert: (v: number) => number } | null>(null);
  const [width, setWidth] = useState(0);

  const mine = useMemo(() => incomePath(born), [born]);
  const others = useMemo(
    () => REFERENCE_COHORTS.filter((b) => b !== born).flatMap(incomePath),
    [born],
  );
  const [selectedAge, setSelectedAge] = useState<number>(() => mine[mine.length - 1]?.age ?? 0);

  useEffect(() => {
    setSelectedAge(mine[mine.length - 1]?.age ?? 0);
  }, [born, mine]);

  const active = mine.find((p) => p.age === selectedAge) ?? mine[mine.length - 1] ?? null;

  useEffect(() => {
    const observer = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!width) return;
    const all = [...others, ...mine];
    const minIndex = Math.min(100, ...all.map((d) => d.index));
    const maxIndex = Math.max(100, ...all.map((d) => d.index));
    const yMin = Math.floor((minIndex - 4) / 5) * 5;
    const yMax = Math.ceil((maxIndex + 4) / 5) * 5;

    const height = Math.max(220, Math.min(320, width * 0.45));
    const plotHeight = Math.max(120, height - 60);
    const minGap = ((yMax - yMin) * 14) / plotHeight;

    // The last reading of each cohort, spread so nearby birth years (e.g. 1974 and 1975) never overlap.
    const ends = (rows: ReturnType<typeof incomePath>) => {
      const last = new Map<number, (typeof rows)[number]>();
      for (const r of rows) last.set(r.born, r);
      return [...last.values()];
    };
    const otherEnds = ends(others);
    const myEnd = mine.slice(-1);
    const allEnds = [
      ...otherEnds.map((d) => ({ ...d, isMine: false })),
      ...myEnd.map((d) => ({ ...d, isMine: true })),
    ];
    // Only collide labels that end near the same age (usually age 20).
    const rightEdge = allEnds.filter((d) => d.age >= WINDOW_AGE - 2);
    const spread = spreadPositions(
      rightEdge.map((d) => ({ id: String(d.born), y: d.index })),
      minGap,
      yMin + minGap * 0.3,
      yMax - minGap * 0.3,
    );
    const placedEnds = allEnds.map((d) => {
      const labelY = spread.get(String(d.born)) ?? d.index;
      const shiftedPx = (Math.abs(labelY - d.index) / (yMax - yMin)) * plotHeight;
      return { ...d, labelY, shifted: shiftedPx > 4 };
    });

    const chart = Plot.plot({
      width,
      height,
      marginLeft: 44,
      marginRight: 54,
      style: { fontFamily: "var(--font-sans)", fontSize: "12px", color: "var(--ink-secondary)", background: "transparent" },
      x: { domain: [0, WINDOW_AGE], label: "Age", labelAnchor: "right", ticks: 11 },
      y: { domain: [yMin, yMax], grid: true, label: "Birth year = 100", labelAnchor: "top" },
      marks: [
        yMin < 100
          ? Plot.rect([{ x1: 0, x2: WINDOW_AGE, y1: yMin, y2: 100 }], {
              x1: "x1",
              x2: "x2",
              y1: "y1",
              y2: "y2",
              fill: "var(--accent)",
              fillOpacity: 0.06,
            })
          : null,
        Plot.ruleY([100], { stroke: "var(--ink-muted)", strokeDasharray: "2 3" }),
        Plot.line(others, { x: "age", y: "index", z: "born", stroke: "var(--rule)", strokeWidth: 1.5 }),
        Plot.link(
          placedEnds.filter((d) => d.shifted),
          {
            x1: "age",
            y1: "index",
            x2: (d) => d.age + 0.5,
            y2: "labelY",
            stroke: "var(--rule)",
            strokeWidth: 1,
          },
        ),
        Plot.text(placedEnds.filter((d) => !d.isMine), {
          x: (d) => d.age + (d.shifted ? 0.6 : 0),
          y: "labelY",
          text: (d) => String(d.born),
          dx: 6,
          textAnchor: "start",
          fill: "var(--ink-muted)",
          stroke: "var(--paper)",
          strokeWidth: 3,
          paintOrder: "stroke",
        }),
        Plot.line(mine, { x: "age", y: "index", stroke: "var(--accent)", strokeWidth: 2.5 }),
        Plot.dot(myEnd, { x: "age", y: "index", r: 3.5, fill: "var(--accent)" }),
        Plot.text(placedEnds.filter((d) => d.isMine), {
          x: (d) => d.age + (d.shifted ? 0.6 : 0),
          y: "labelY",
          text: (d) => String(d.born),
          dx: 6,
          textAnchor: "start",
          fill: "var(--accent)",
          fontWeight: 600,
          stroke: "var(--paper)",
          strokeWidth: 4,
          paintOrder: "stroke",
        }),
        active ? Plot.ruleX([active.age], { stroke: "var(--accent)", strokeWidth: 1 }) : null,
        active
          ? Plot.dot([active], {
              x: "age",
              y: "index",
              r: 4.5,
              fill: "var(--paper)",
              stroke: "var(--accent)",
              strokeWidth: 2,
            })
          : null,
      ],
    });
    scale.current = chart.scale("x") as { invert: (v: number) => number };
    box.current!.replaceChildren(chart);
    return () => chart.remove();
  }, [width, born, mine, others, active]);

  function nearest(age: number) {
    if (!mine.length) return;
    let best = mine[0];
    for (const p of mine) if (Math.abs(p.age - age) < Math.abs(best.age - age)) best = p;
    setSelectedAge(best.age);
  }

  function onPointer(event: React.PointerEvent<HTMLDivElement>) {
    if (!scale.current || !mine.length) return;
    const left = box.current!.getBoundingClientRect().left;
    nearest(scale.current.invert(event.clientX - left));
  }

  function onKey(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!active || !mine.length) return;
    const i = mine.findIndex((p) => p.age === active.age);
    const step = event.shiftKey ? 5 : 1;
    if (event.key === "ArrowLeft" || event.key === "h" || event.key === "H") {
      setSelectedAge(mine[Math.max(0, i - step)].age);
    } else if (event.key === "ArrowRight" || event.key === "l" || event.key === "L") {
      setSelectedAge(mine[Math.min(mine.length - 1, i + step)].age);
    } else {
      return;
    }
    event.preventDefault();
  }

  return (
    <div>
      {active && (
        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2 text-xs tabular-nums">
          <span className="text-ink font-medium">
            Age {active.age} ({active.year}): {active.index.toFixed(1)}{" "}
            <span className="text-ink-muted font-normal">({signedDelta(active.index)})</span>
          </span>
          <span className="text-ink-muted hidden sm:inline">Hover or h / l to scrub</span>
        </div>
      )}
      <div
        ref={box}
        role="slider"
        tabIndex={0}
        aria-label={`Income per person from birth to age 20 for people born in ${born}. Use h/l or left and right arrow keys to move between ages.`}
        aria-valuemin={mine[0]?.age ?? 0}
        aria-valuemax={mine[mine.length - 1]?.age ?? 0}
        aria-valuenow={active?.age ?? 0}
        aria-valuetext={active ? `Age ${active.age} (${active.year}): ${active.index.toFixed(1)}` : undefined}
        className="cursor-crosshair touch-none select-none"
        onPointerMove={onPointer}
        onPointerDown={onPointer}
        onKeyDown={onKey}
      />
      <p className="text-ink-muted mt-2 flex items-center gap-2 text-xs">
        <span aria-hidden="true" className="inline-block h-3 w-3 shrink-0" style={{ background: "color-mix(in srgb, var(--accent) 12%, var(--paper))" }} />
        <span>Shaded below 100: income per person below the birth-year level.</span>
      </p>
    </div>
  );
}
