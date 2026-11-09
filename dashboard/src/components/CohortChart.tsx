import { useEffect, useRef, useState } from "react";
import * as Plot from "@observablehq/plot";
import { incomePath, REFERENCE_COHORTS, WINDOW_AGE } from "../lib/cohort";

// Income per person from birth to age 20, birth year = 100. The reader's
// cohort in the accent; the notebook's four reference cohorts faint behind,
// each labelled at its end so identity never rests on colour.
export default function CohortChart({ born }: { born: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const observer = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!width) return;
    const others = REFERENCE_COHORTS.filter((b) => b !== born).flatMap(incomePath);
    const mine = incomePath(born);
    // The last reading of each cohort, where its label goes.
    const ends = (rows: ReturnType<typeof incomePath>) => {
      const last = new Map<number, (typeof rows)[number]>();
      for (const r of rows) last.set(r.born, r);
      return [...last.values()];
    };

    const chart = Plot.plot({
      width,
      height: Math.max(220, Math.min(320, width * 0.45)),
      marginLeft: 44,
      marginRight: 48,
      style: { fontFamily: "var(--font-sans)", fontSize: "12px", color: "var(--ink-secondary)", background: "transparent" },
      x: { domain: [0, WINDOW_AGE], label: "Age", labelAnchor: "right", ticks: 11 },
      y: { grid: true, label: "Birth year = 100", labelAnchor: "top" },
      marks: [
        Plot.ruleY([100], { stroke: "var(--ink-muted)", strokeDasharray: "2 3" }),
        Plot.line(others, { x: "age", y: "index", z: "born", stroke: "var(--rule)", strokeWidth: 1.5 }),
        Plot.text(ends(others), { x: "age", y: "index", text: (d) => String(d.born), dx: 6, textAnchor: "start", fill: "var(--ink-muted)" }),
        Plot.line(mine, { x: "age", y: "index", stroke: "var(--accent)", strokeWidth: 2.5 }),
        Plot.dot(mine.slice(-1), { x: "age", y: "index", r: 4, fill: "var(--accent)" }),
        Plot.text(mine.slice(-1), { x: "age", y: "index", text: (d) => String(d.born), dx: 6, textAnchor: "start", fill: "var(--accent)", fontWeight: 600 }),
      ],
    });
    box.current!.replaceChildren(chart);
    return () => chart.remove();
  }, [width, born]);

  return <div ref={box} role="img" aria-label={`Income per person from birth to age 20 for people born in ${born}, against the 1960, 1975, 1990 and 2005 cohorts.`} />;
}
