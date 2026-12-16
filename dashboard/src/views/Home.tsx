import { useState } from "react";
import { Link } from "react-router";
import kpisJson from "../data/kpis.json";
import type { Kpi } from "../data/types";
import Sparkline from "../components/Sparkline";
import YearContextStrip from "../components/YearContextStrip";
import { formatChange, formatValue, VERDICT_LABEL } from "../lib/format";
import { useYearKeys } from "../lib/useYearKeys";
import { FIRST_YEAR, LAST_YEAR } from "../pages";

const KPIS = kpisJson as Kpi[];

// Held back from the front page until Xein settles how to present it
// (M6-BUILD-LOG.md, "Waiting on Xein").
const FRAMING_PENDING = new Set(["gini"]);

const DIRECTION_WORD = { better: "better", worse: "worse", flat: "flat" };

function Reading({ kpi, which }: { kpi: Kpi; which: "start" | "end" }) {
  const w = kpi.long_run;
  return (
    <>
      <span className="text-ink">{formatValue(kpi, which === "start" ? w.start_value : w.end_value)}</span>
      <span className="text-ink-muted ml-1.5 text-xs">{which === "start" ? w.start : w.end}</span>
    </>
  );
}

function VerdictCell({ kpi }: { kpi: Kpi }) {
  const v = VERDICT_LABEL[kpi.verdict];
  return (
    <>
      <span className="text-ink font-medium">
        <span aria-hidden="true" className="mr-1.5 inline-block w-3 text-center">{v.glyph}</span>
        {v.word}
      </span>
      <span className="text-ink-muted block text-xs">
        long run {DIRECTION_WORD[kpi.long_direction]} · since {kpi.recent.start} {DIRECTION_WORD[kpi.recent_direction]}
      </span>
    </>
  );
}

function Pending() {
  return <span className="text-ink-muted text-xs italic">Framing pending</span>;
}

export default function Home() {
  const [selectedYear, setSelectedYear] = useState(LAST_YEAR);
  const [hoveredYear, setHoveredYear] = useState<number | null>(null);
  const activeYear = hoveredYear ?? selectedYear;

  useYearKeys({
    onStep: (delta) =>
      setSelectedYear((y) => Math.min(LAST_YEAR, Math.max(FIRST_YEAR, y + delta))),
  });

  return (
    <article>
      <h1 className="font-serif max-w-3xl text-[length:var(--text-2xl)] leading-tight text-balance">
        Did the average Filipino’s life get better between 1960 and 2025?
      </h1>
      <p className="font-serif text-ink-secondary mt-4 max-w-3xl text-[length:var(--text-lg)]">
        Mostly yes, and slower than next door. Income per person is 3.6 times its 1960 level, yet
        the Philippines went from second-richest of four neighbours to poorest of five.
      </p>

      <div className="mt-12 flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-ink-secondary text-xs tracking-widest uppercase">Five measures</h2>
        <label className="flex w-full max-w-sm flex-col gap-1">
          <span className="text-ink-secondary flex justify-between text-xs tabular-nums">
            <span>Scrub year: <strong className="text-ink font-semibold">{activeYear}</strong></span>
            <span className="text-ink-muted">h / l or ← / →</span>
          </span>
          <input
            type="range"
            min={FIRST_YEAR}
            max={LAST_YEAR}
            value={activeYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="w-full accent-[var(--accent)]"
          />
        </label>
      </div>

      {/* Desktop and tablet: the ledger table. */}
      <table className="mt-3 hidden w-full table-fixed border-collapse text-sm tabular-nums sm:table" style={{ borderTop: "var(--rule-double)", borderBottom: "var(--rule-double)" }}>
        <colgroup>
          <col className="w-[28%]" />
          <col className="w-[13%]" />
          <col className="w-[13%]" />
          <col className="w-[10%]" />
          <col className="w-[16%]" />
          <col className="w-[20%]" />
        </colgroup>
        <thead>
          <tr className="text-ink-secondary text-left text-xs" style={{ borderBottom: "var(--rule-dotted)" }}>
            <th scope="col" className="py-2 pr-4 font-normal">Measure</th>
            <th scope="col" className="py-2 pr-4 text-right font-normal">First</th>
            <th scope="col" className="py-2 pr-4 text-right font-normal">Latest</th>
            <th scope="col" className="py-2 pr-4 text-right font-normal">Change</th>
            <th scope="col" className="py-2 pr-4 font-normal">1960–2025</th>
            <th scope="col" className="py-2 font-normal">Verdict</th>
          </tr>
        </thead>
        <tbody>
          {KPIS.map((kpi) => {
            const pending = FRAMING_PENDING.has(kpi.id);
            const atYear = kpi.series.find((p) => p.year === activeYear);
            return (
              <tr key={kpi.id} className="hover:bg-paper-raised h-16 align-middle" style={{ borderBottom: "var(--rule-hair)" }}>
                <th scope="row" className="py-3 pr-4 text-left font-normal">
                  <Link to={`/kpi/${kpi.id}`} className="text-ink hover:text-accent underline-offset-4 hover:underline">
                    {kpi.kpi}
                  </Link>
                  <span className="text-ink-muted block truncate text-xs">
                    {kpi.unit}
                    {!pending && activeYear !== LAST_YEAR && (
                      <> · <span className="text-accent">{activeYear}: {atYear ? formatValue(kpi, atYear.value) : "no reading"}</span></>
                    )}
                  </span>
                </th>
                {pending ? (
                  <td colSpan={5} className="py-3"><Pending /></td>
                ) : (
                  <>
                    <td className="py-3 pr-4 text-right whitespace-nowrap"><Reading kpi={kpi} which="start" /></td>
                    <td className="py-3 pr-4 text-right whitespace-nowrap"><Reading kpi={kpi} which="end" /></td>
                    <td className="text-ink py-3 pr-4 text-right whitespace-nowrap">{formatChange(kpi)}</td>
                    <td className="py-3 pr-4">
                      <Sparkline
                        series={kpi.series}
                        since={kpi.since}
                        activeYear={activeYear}
                        onHoverYear={setHoveredYear}
                        format={(v) => formatValue(kpi, v)}
                        label={`${kpi.kpi}, ${kpi.series[0].year} to ${kpi.series[kpi.series.length - 1].year}`}
                      />
                    </td>
                    <td className="py-3"><VerdictCell kpi={kpi} /></td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Phones: one card per measure. */}
      <ol className="mt-3 sm:hidden" style={{ borderTop: "var(--rule-double)", borderBottom: "var(--rule-double)" }}>
        {KPIS.map((kpi) => {
          const pending = FRAMING_PENDING.has(kpi.id);
          const atYear = kpi.series.find((p) => p.year === activeYear);
          return (
            <li key={kpi.id} className="py-4 text-sm tabular-nums" style={{ borderBottom: "var(--rule-hair)" }}>
              <Link to={`/kpi/${kpi.id}`} className="text-ink font-medium">{kpi.kpi}</Link>
              <span className="text-ink-muted block text-xs">
                {kpi.unit}
                {!pending && activeYear !== LAST_YEAR && (
                  <> · <span className="text-accent">{activeYear}: {atYear ? formatValue(kpi, atYear.value) : "no reading"}</span></>
                )}
              </span>
              {pending ? (
                <div className="mt-2"><Pending /></div>
              ) : (
                <>
                  <div className="mt-2 flex items-baseline justify-between gap-3">
                    <span><Reading kpi={kpi} which="start" /> → <Reading kpi={kpi} which="end" /></span>
                    <span className="text-ink">{formatChange(kpi)}</span>
                  </div>
                  <div className="mt-2">
                    <Sparkline
                      series={kpi.series}
                      since={kpi.since}
                      activeYear={activeYear}
                      onHoverYear={setHoveredYear}
                      format={(v) => formatValue(kpi, v)}
                      label={kpi.kpi}
                    />
                  </div>
                  <div className="mt-2"><VerdictCell kpi={kpi} /></div>
                </>
              )}
            </li>
          );
        })}
      </ol>

      <YearContextStrip year={activeYear} limit={2} className="mt-5 max-w-3xl" />

      <p className="text-ink-secondary mt-6 max-w-3xl text-sm">
        What this cannot say: every number except the rice ratio is a national average, so none
        shows how a given household, region or income group fared. Nothing here shows cause.
      </p>
      <p className="text-ink-muted mt-2 text-xs">
        Improved means better over the whole record and over the last ten years. A move under 5% counts as flat.
      </p>
    </article>
  );
}
