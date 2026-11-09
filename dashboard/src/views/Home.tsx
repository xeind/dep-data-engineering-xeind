import { Link } from "react-router";
import kpisJson from "../data/kpis.json";
import type { Kpi } from "../data/types";
import Sparkline from "../components/Sparkline";
import { formatChange, formatValue, VERDICT_LABEL } from "../lib/format";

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
  return (
    <article>
      <h1 className="font-serif max-w-3xl text-[length:var(--text-2xl)] leading-tight text-balance">
        Did the average Filipino’s life get better between 1960 and 2025?
      </h1>
      <p className="font-serif text-ink-secondary mt-4 max-w-3xl text-[length:var(--text-lg)]">
        Mostly yes, and slower than next door. Income per person is 3.6 times its 1960 level, yet
        the Philippines went from second-richest of four neighbours to poorest of five.
      </p>

      <h2 className="text-ink-secondary mt-12 text-xs tracking-widest uppercase">Five measures</h2>

      {/* Desktop and tablet: the ledger table. */}
      <table className="mt-3 hidden w-full border-collapse text-sm tabular-nums sm:table" style={{ borderTop: "var(--rule-double)", borderBottom: "var(--rule-double)" }}>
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
            return (
              <tr key={kpi.id} className="hover:bg-paper-raised align-middle" style={{ borderBottom: "var(--rule-hair)" }}>
                <th scope="row" className="py-3 pr-4 text-left font-normal">
                  <Link to={`/kpi/${kpi.id}`} className="text-ink hover:text-accent underline-offset-4 hover:underline">
                    {kpi.kpi}
                  </Link>
                  <span className="text-ink-muted block text-xs">{kpi.unit}</span>
                </th>
                {pending ? (
                  <td colSpan={5} className="py-3"><Pending /></td>
                ) : (
                  <>
                    <td className="py-3 pr-4 text-right whitespace-nowrap"><Reading kpi={kpi} which="start" /></td>
                    <td className="py-3 pr-4 text-right whitespace-nowrap"><Reading kpi={kpi} which="end" /></td>
                    <td className="text-ink py-3 pr-4 text-right whitespace-nowrap">{formatChange(kpi)}</td>
                    <td className="py-3 pr-4">
                      <Sparkline series={kpi.series} since={kpi.since} format={(v) => formatValue(kpi, v)}
                        label={`${kpi.kpi}, ${kpi.series[0].year} to ${kpi.series[kpi.series.length - 1].year}`} />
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
          return (
            <li key={kpi.id} className="py-4 text-sm tabular-nums" style={{ borderBottom: "var(--rule-hair)" }}>
              <Link to={`/kpi/${kpi.id}`} className="text-ink font-medium">{kpi.kpi}</Link>
              <span className="text-ink-muted block text-xs">{kpi.unit}</span>
              {pending ? (
                <div className="mt-2"><Pending /></div>
              ) : (
                <>
                  <div className="mt-2 flex items-baseline justify-between gap-3">
                    <span><Reading kpi={kpi} which="start" /> → <Reading kpi={kpi} which="end" /></span>
                    <span className="text-ink">{formatChange(kpi)}</span>
                  </div>
                  <div className="mt-2"><Sparkline series={kpi.series} since={kpi.since} format={(v) => formatValue(kpi, v)} label={kpi.kpi} /></div>
                  <div className="mt-2"><VerdictCell kpi={kpi} /></div>
                </>
              )}
            </li>
          );
        })}
      </ol>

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
