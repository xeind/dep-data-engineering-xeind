import { useEffect, useState } from "react";
import { Command } from "cmdk";
import { useNavigate } from "react-router";
import { FIRST_YEAR, LAST_YEAR, PAGES } from "../pages";
import kpisJson from "../data/kpis.json";
import presidenciesJson from "../data/presidencies.json";

const KPIS = kpisJson as { id: string; kpi: string; unit: string }[];
const PRESIDENTS = (presidenciesJson as { rows: { president: string; term: string }[] }).rows;
const YEARS = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, i) => LAST_YEAR - i);

/**
 * Every typed word must appear in the item's text; a word that starts the
 * text or one of its words ranks higher. cmdk's default fuzzy match was too
 * loose for this menu: "rice" ranked the Ledger page first, and "marcos"
 * matched "Real GDP per capita constant".
 */
function filter(value: string, search: string) {
  const text = value.toLowerCase();
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  let score = 0;
  for (const w of words) {
    const at = text.indexOf(w);
    if (at < 0) return 0;
    score += at === 0 ? 3 : /[\s(–-]/.test(text[at - 1]) ? 2 : 1;
  }
  return score / (words.length * 3);
}

const ITEM ="flex cursor-pointer items-baseline justify-between gap-4 rounded px-2 py-1.5 text-sm data-[selected=true]:bg-paper data-[selected=true]:text-accent";
const GROUP = "[&_[cmdk-group-heading]]:text-ink-muted [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:tracking-widest [&_[cmdk-group-heading]]:uppercase";

// ⌘K / Ctrl+K: jump to any page, measure, year, birth year or administration.
export default function JumpMenu() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((o) => !o);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function go(to: string) {
    setOpen(false);
    setSearch("");
    navigate(to);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-ink-secondary hover:text-ink border-rule rounded border px-2 py-1 text-xs"
        aria-keyshortcuts="Meta+K Control+K"
      >
        Jump ⌘K
      </button>
      <Command.Dialog
        open={open}
        onOpenChange={setOpen}
        label="Jump to a page, measure, year or administration"
        filter={filter}
        overlayClassName="fixed inset-0 z-40 bg-black/30"
        contentClassName="fixed top-[12vh] left-1/2 z-50 w-[min(34rem,92vw)] -translate-x-1/2 rounded border border-[var(--rule)] bg-paper-raised text-ink shadow-lg"
      >
        <Command.Input
          value={search}
          onValueChange={setSearch}
          placeholder="Search: 1975, rice, Marcos, neighbours…"
          className="w-full bg-transparent px-4 py-3 text-base outline-none placeholder:text-[var(--ink-muted)] focus-visible:outline-none"
          style={{ borderBottom: "var(--rule-double)" }}
        />
        <Command.List className="max-h-[60vh] overflow-y-auto p-2">
          <Command.Empty className="text-ink-muted px-2 py-4 text-sm">Nothing in the ledger matches “{search}”.</Command.Empty>

          <Command.Group heading="Pages" className={GROUP}>
            {PAGES.map((p) => (
              <Command.Item key={p.href} value={`page ${p.title} ${p.question}`} onSelect={() => go(p.href)} className={ITEM}>
                <span>{p.title}</span><span className="text-ink-muted text-xs">{p.question}</span>
              </Command.Item>
            ))}
          </Command.Group>

          <Command.Group heading="Measures" className={GROUP}>
            {KPIS.map((k) => (
              <Command.Item key={k.id} value={`measure ${k.kpi} ${k.unit}`} onSelect={() => go(`/kpi/${k.id}`)} className={ITEM}>
                <span>{k.kpi}</span><span className="text-ink-muted text-xs">{k.unit}</span>
              </Command.Item>
            ))}
          </Command.Group>

          {/* Years and administrations only once the reader types: 152 rows would bury the rest. */}
          {search.trim() && (
            <>
              <Command.Group heading="Administrations" className={GROUP}>
                {PRESIDENTS.map((p) => (
                  <Command.Item key={p.president} value={`president ${p.president} ${p.term}`} onSelect={() => go("/presidents")} className={ITEM}>
                    <span>{p.president}</span><span className="text-ink-muted text-xs tabular-nums">{p.term.replace("-", "–")}</span>
                  </Command.Item>
                ))}
              </Command.Group>
              <Command.Group heading="Years" className={GROUP}>
                {YEARS.map((y) => (
                  <Command.Item key={`year-${y}`} value={`year ${y}`} onSelect={() => go(`/year/${y}`)} className={ITEM}>
                    <span className="tabular-nums">The Philippines in {y}</span><span className="text-ink-muted text-xs">Year</span>
                  </Command.Item>
                ))}
                {YEARS.map((y) => (
                  <Command.Item key={`born-${y}`} value={`born ${y}`} onSelect={() => go(`/born/${y}`)} className={ITEM}>
                    <span className="tabular-nums">Born in {y}</span><span className="text-ink-muted text-xs">Born</span>
                  </Command.Item>
                ))}
              </Command.Group>
            </>
          )}
        </Command.List>
      </Command.Dialog>
    </>
  );
}
