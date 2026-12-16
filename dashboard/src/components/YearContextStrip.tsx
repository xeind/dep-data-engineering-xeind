import { eventsIn } from "../lib/events";
import type { YearEvent } from "../data/types";

const SCOPE_LABEL: Record<YearEvent["scope"], string> = {
  ph: "PH",
  global: "World",
  price: "Price",
};

type Props = {
  year: number;
  anchor?: string;
  preferGlobal?: boolean;
  limit?: number;
  className?: string;
};

/**
 * Quiet newspaper-style "In {year}" strip paired with a year slider.
 * Every line states what happened (never causal) and links to its source.
 */
export default function YearContextStrip({
  year,
  anchor,
  preferGlobal,
  limit = 3,
  className = "mt-4",
}: Props) {
  const items = eventsIn(year, { anchor, preferGlobal, limit });
  if (!items.length) return null;

  return (
    <section
      aria-label={`Events in ${year}`}
      className={`border-accent/60 border-l-2 pl-3 text-xs ${className}`}
    >
      <p className="text-ink-secondary tracking-widest uppercase tabular-nums">In {year}</p>
      <ul className="mt-1.5 space-y-1">
        {items.map((e, idx) => (
          <li key={`${e.year}-${idx}`} className="text-ink-secondary flex flex-wrap items-baseline gap-x-2">
            <span className="text-ink-muted w-10 shrink-0 text-[10px] tracking-wider uppercase">
              {SCOPE_LABEL[e.scope]}
            </span>
            <span className="text-ink flex-1">{e.text}</span>
            <a
              href={e.url}
              target="_blank"
              rel="noreferrer"
              className="text-ink-muted hover:text-accent shrink-0 underline-offset-2 hover:underline"
            >
              {e.source}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
