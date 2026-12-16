import yearEventsJson from "../data/year_events.json";
import type { YearEvent } from "../data/types";

const EVENTS = yearEventsJson as YearEvent[];
const BY_YEAR = new Map<number, YearEvent[]>();
for (const e of EVENTS) {
  const list = BY_YEAR.get(e.year);
  if (list) list.push(e);
  else BY_YEAR.set(e.year, [e]);
}

const SCOPE_ORDER: Record<YearEvent["scope"], number> = { price: 0, ph: 1, global: 2 };

export function eventsIn(
  year: number,
  options?: { anchor?: string; preferGlobal?: boolean; limit?: number },
): YearEvent[] {
  const list = BY_YEAR.get(year);
  if (!list || !list.length) return [];
  const anchor = options?.anchor;
  const preferGlobal = options?.preferGlobal ?? false;

  const sorted = [...list].sort((a, b) => {
    if (anchor) {
      const aMatch = a.anchors.includes(anchor) ? 0 : 1;
      const bMatch = b.anchors.includes(anchor) ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
    }
    if (preferGlobal) {
      const aG = a.scope === "global" ? 0 : 1;
      const bG = b.scope === "global" ? 0 : 1;
      if (aG !== bG) return aG - bG;
    }
    return SCOPE_ORDER[a.scope] - SCOPE_ORDER[b.scope];
  });

  return options?.limit ? sorted.slice(0, options.limit) : sorted;
}
