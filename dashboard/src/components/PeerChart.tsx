import { useEffect, useRef, useState } from "react";
import * as Plot from "@observablehq/plot";
import { COUNTRIES, PEER_ROWS, type MeasureKey } from "../lib/peers";

type Props = { measure: MeasureKey; year: number; format: (v: number) => string; label: string };

// All five countries over time. Colours come from the fixed country slots;
// every line is labelled at its end, so identity never rests on colour.
export default function PeerChart({ measure, year, format, label }: Props) {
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
    const top = Math.max(...rows.map((r) => r.value));
    const gap = (top * 16) / (height - 50); // about 16 px in data units
    const labels = [...last].sort((a, b) => a.value - b.value).map((d) => ({ ...d, labelY: d.value }));
    for (let i = 1; i < labels.length; i++) {
      labels[i].labelY = Math.max(labels[i].labelY, labels[i - 1].labelY + gap);
    }

    const chart = Plot.plot({
      width,
      height,
      marginLeft: 56,
      marginRight: 84,
      style: { fontFamily: "var(--font-sans)", fontSize: "12px", color: "var(--ink-secondary)", background: "transparent" },
      x: { domain: [1960, 2025], tickFormat: "d", label: null },
      y: { zero: true, grid: true, label: null, tickFormat: format },
      marks: [
        Plot.ruleX([year], { stroke: "var(--ink-muted)", strokeDasharray: "2 3" }),
        Plot.line(rows, { x: "year", y: "value", z: "code", stroke: (d) => color[d.code], strokeWidth: (d) => (d.code === "PH" ? 3 : 1.75) }),
        // fontWeight is a constant in Plot, not a channel: two marks.
        Plot.text(labels.filter((d) => d.code !== "PH"), { x: "year", y: "labelY", text: "name", dx: 6, textAnchor: "start", fill: "var(--ink)" }),
        Plot.text(labels.filter((d) => d.code === "PH"), { x: "year", y: "labelY", text: "name", dx: 6, textAnchor: "start", fill: "var(--ink)", fontWeight: 700 }),
      ],
    });
    box.current!.replaceChildren(chart);
    return () => chart.remove();
  }, [width, measure, year, format]);

  return <div ref={box} role="img" aria-label={label} />;
}
