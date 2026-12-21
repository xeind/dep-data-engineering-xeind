import type { ReactNode } from "react";
import type { Annotation } from "../data/types";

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

/** Plot text options for a numeral; the paper-coloured stroke is a halo behind the fill. */
export const NUMERAL = {
  fill: "var(--ink)",
  fontSize: 11,
  fontWeight: 600,
  stroke: "var(--paper)",
  strokeWidth: 4,
  paintOrder: "stroke",
} as const;

/** The key: optional rows first (a shading swatch), then each numbered marker. */
export default function ChartKey({
  annotations,
  children,
}: {
  annotations: Annotation[];
  children?: ReactNode;
}) {
  return (
    <ol className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
      {children}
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
  );
}
