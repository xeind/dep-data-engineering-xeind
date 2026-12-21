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

  return (
    <section
      aria-label={`Events in ${year}`}
      style={{ minHeight: `${1.8 + limit * 2.25}rem` }}
      className={`border-accent/60 min-w-0 border-l-2 pl-3 text-xs ${className}`}
    >
      <p className="text-ink-secondary tracking-widest uppercase tabular-nums">In {year}</p>
      <ul className="mt-1.5 space-y-1.5">
        {items.map((e, idx) => (
          <li key={`${e.year}-${idx}`} className="text-ink-secondary flex items-baseline gap-x-2">
            <span className="text-ink-muted w-10 shrink-0 text-[10px] tracking-wider uppercase">
              {SCOPE_LABEL[e.scope]}
            </span>
            <span className="text-ink min-w-0 flex-1 leading-snug">
              {e.text}{" "}
              <a
                href={e.url}
                target="_blank"
                rel="noreferrer"
                className="text-ink-muted hover:text-accent whitespace-nowrap underline-offset-2 hover:underline"
              >
                {e.source}
              </a>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
