import { useEffect, useMemo, useRef, useState } from "react";
import { motion, MotionConfig } from "motion/react";
import PeerChart from "../components/PeerChart";
import PeerRaceChart, { RACE_FIRST_YEAR, RACE_LAST_YEAR } from "../components/PeerRaceChart";
import ChartKey from "../components/ChartKey";
import YearContextStrip from "../components/YearContextStrip";
import annotationsJson from "../data/annotations.json";
import type { Annotation } from "../data/types";
import { MEASURES, ranking, yearSpan, type MeasureKey } from "../lib/peers";
import { useYearKeys } from "../lib/useYearKeys";

const PLAY_STEP_MS = 180;
const ANNOTATIONS = annotationsJson as Annotation[];
// Only income spans a range wide enough (over 20 times, lowest reading to
// highest) for a linear axis to flatten the early decades.
const LOG_MEASURE: MeasureKey = "gdp_per_capita_const";

export default function NeighboursPage() {
  const [view, setView] = useState<"lines" | "race">("lines");
  const [key, setKey] = useState<MeasureKey>("gdp_per_capita_const");
  const measure = MEASURES.find((m) => m.key === key)!;
  const [measureFirst, measureLast] = yearSpan(key);
  const first = view === "race" ? RACE_FIRST_YEAR : measureFirst;
  const last = view === "race" ? RACE_LAST_YEAR : measureLast;
  const [year, setYear] = useState(measureFirst);
  const [playing, setPlaying] = useState(false);
  const [logScale, setLogScale] = useState(true);
  const log = key === LOG_MEASURE && logScale;
  const annotations = useMemo(() => ANNOTATIONS.filter((a) => a.chart === `peers:${key}`), [key]);
  const timer = useRef<number | null>(null);

  // A measure change keeps the year if the new measure covers it (and stays within race bounds in race view).
  function chooseMeasure(next: MeasureKey) {
    const [a, b] = yearSpan(next);
    const lo = view === "race" ? Math.max(a, RACE_FIRST_YEAR) : a;
    const hi = view === "race" ? Math.min(b, RACE_LAST_YEAR) : b;
    setKey(next);
    setYear((y) => Math.min(Math.max(y, lo), hi));
  }

  function chooseView(next: "lines" | "race") {
    setView(next);
    if (next === "race") {
      setYear((y) => Math.min(Math.max(y, RACE_FIRST_YEAR), RACE_LAST_YEAR));
    }
  }

  // Play sweeps from the first year to the last, one year per step.
  useEffect(() => {
    if (!playing) return;
    timer.current = window.setInterval(() => {
      setYear((y) => {
        if (y >= last) {
          setPlaying(false);
          return y;
        }
        return y + 1;
      });
    }, PLAY_STEP_MS);
    return () => window.clearInterval(timer.current!);
  }, [playing, last]);

  useYearKeys({
    onStep: (delta) => {
      setPlaying(false);
      setYear((y) => Math.min(last, Math.max(first, y + delta)));
    },
    onTogglePlay: () => {
      setPlaying((p) => {
        if (!p && year >= last) setYear(first);
        return !p;
      });
    },
  });

  const { measured, missing } = ranking(key, year);
  const top = measured.length ? Math.max(...measured.map((r) => r.value)) : 1;
  const phRank = measured.findIndex((r) => r.code === "PH") + 1;

  return (
    <MotionConfig reducedMotion="user">
      <article>
        <h1 className="font-serif text-[length:var(--text-xl)]">Neighbours</h1>
        <p className="font-serif text-ink-secondary mt-2 max-w-3xl text-[length:var(--text-lg)]">
          In 1960 the Philippines was second-richest of the four neighbours with data and lived longest of all five. By the
          latest year it is last on income, life expectancy and infant mortality.
        </p>

        <div className="mt-8 flex flex-wrap items-end gap-x-8 gap-y-4 text-sm">
          <label className="flex flex-col gap-1">
            <span className="text-ink-secondary text-xs tracking-widest uppercase">Measure</span>
            <select value={key} onChange={(e) => chooseMeasure(e.target.value as MeasureKey)}
              className="border-rule bg-paper-raised rounded border px-2 py-1">
              {MEASURES.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
            </select>
          </label>

          <label className="flex min-w-64 flex-1 flex-col gap-1">
            <span className="text-ink-secondary text-xs tracking-widest uppercase">Year</span>
            <input type="range" min={first} max={last} value={year}
              onChange={(e) => { setPlaying(false); setYear(Number(e.target.value)); }}
              className="w-full accent-[var(--accent)]" />
            <span className="text-ink-muted flex justify-between text-xs tabular-nums"><span>{first}</span><span className="hidden sm:inline">h / l or ← / → · space to play</span><span>{last}</span></span>
          </label>

          <button type="button"
            onClick={() => { if (!playing && year >= last) setYear(first); setPlaying((p) => !p); }}
            className="border-ink text-ink hover:bg-ink hover:text-paper rounded border px-3 py-1">
            {playing ? "❚❚ Pause" : year >= last ? "↺ Replay" : "▶ Play"}
          </button>
        </div>

        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,26rem)_1fr]">
          <section aria-live="polite" className="min-w-0">
            <p className="font-serif text-[length:var(--text-2xl)] leading-none tabular-nums">{year}</p>
            <p className="text-ink-secondary mt-2 text-sm">
              {measure.unit}. {measure.better ? `${measure.better === "higher" ? "Highest" : "Lowest"} first.` : "Highest share first: more of GDP rests on money sent from abroad."}
              {phRank > 0 && <> The Philippines ranks <strong className="text-ink">{phRank} of {measured.length}</strong>.</>}
            </p>

            <table className="mt-4 w-full border-collapse text-sm tabular-nums" style={{ borderTop: "var(--rule-double)", borderBottom: "var(--rule-double)" }}>
              <thead className="sr-only">
                <tr><th scope="col">Rank</th><th scope="col">Country</th><th scope="col">Value</th></tr>
              </thead>
              <tbody>
                {measured.map((r, i) => (
                  <motion.tr key={r.code} layout transition={{ type: "spring", stiffness: 500, damping: 40 }}
                    className={r.code === "PH" ? "font-semibold" : ""}
                    style={{ borderBottom: "var(--rule-hair)", boxShadow: r.code === "PH" ? "inset 3px 0 0 var(--accent)" : undefined }}>
                    <td className="text-ink-muted w-8 py-2.5 pl-2 text-xs">{i + 1}</td>
                    <th scope="row" className={`py-2.5 pr-3 text-left ${r.code === "PH" ? "font-semibold" : "font-normal"}`}>
                      <span aria-hidden="true" className="mr-2 inline-block size-2.5 rounded-full align-middle" style={{ background: r.color }} />
                      {r.name}
                    </th>
                    <td className="py-2.5 text-right whitespace-nowrap">
                      <span className="mr-3 inline-block h-1.5 align-middle" style={{ width: `${(r.value / top) * 6}rem`, background: "var(--ink-secondary)" }} aria-hidden="true" />
                      {measure.format(r.value)}
                    </td>
                  </motion.tr>
                ))}
                {missing.map((r) => (
                  <tr key={r.code} className="text-ink-muted" style={{ borderBottom: "var(--rule-hair)" }}>
                    <td className="py-2.5 pl-2 text-xs">—</td>
                    <th scope="row" className="py-2.5 pr-3 text-left font-normal">{r.name}</th>
                    <td className="py-2.5 text-right text-xs">no reading in {year}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <YearContextStrip year={year} preferGlobal limit={2} className="mt-5" />
          </section>

          <figure>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div role="group" aria-label="Chart view" className="flex">
                {([["lines", "Lines"], ["race", "Wealth × Health"]] as const).map(([value, text]) => (
                  <button key={value} type="button" aria-pressed={view === value} onClick={() => chooseView(value)}
                    className={`border-ink -ml-px border px-3 py-1 first:rounded-l last:rounded-r ${view === value ? "bg-ink text-paper" : "text-ink hover:bg-paper-raised"}`}>
                    {text}
                  </button>
                ))}
              </div>
              {view === "lines" && key === LOG_MEASURE && (
                <div role="group" aria-label="Axis scale" className="flex">
                  {([[true, "Log"], [false, "Linear"]] as const).map(([value, text]) => (
                    <button key={text} type="button" aria-pressed={logScale === value} onClick={() => setLogScale(value)}
                      className={`border-ink -ml-px border px-3 py-1 first:rounded-l last:rounded-r ${logScale === value ? "bg-ink text-paper" : "text-ink hover:bg-paper-raised"}`}>
                      {text}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {view === "race" ? (
              <>
                <PeerRaceChart
                  year={year}
                  label={`GDP per capita against life expectancy for five countries, ${RACE_FIRST_YEAR} to ${year}`}
                />
                <figcaption className="text-ink-muted mt-3 text-xs">
                  Hollow dots mark each country’s first reading (1960; Viet Nam 1984). Trails trace each country up to {year}.
                  Life expectancy runs through {RACE_LAST_YEAR}.
                </figcaption>
              </>
            ) : (
              <>
                <PeerChart
                  measure={key}
                  year={year}
                  onSelectYear={(y) => { setPlaying(false); setYear(Math.min(last, Math.max(first, y))); }}
                  format={measure.format}
                  unit={log ? `${measure.unit}, log scale` : measure.unit}
                  log={log}
                  annotations={annotations}
                  label={`${measure.label} for five countries, ${first} to ${last}`}
                />
                <figcaption className="text-ink-secondary mt-3 text-xs">
                  <p className="text-ink-muted mb-2">
                    Dashed line: the year in the table (click or drag the chart to scrub). Colours stay with each country, not its rank.
                    {log && " On a log scale equal steps are equal growth rates, so a steeper line grew faster."}
                  </p>
                  <ChartKey annotations={annotations} />
                </figcaption>
              </>
            )}
          </figure>
        </div>

        <p className="text-ink-muted mt-8 max-w-3xl text-xs">
          Source: World Bank, the same series for all five countries. Gini is left out: the countries’ surveys use different bases
          and do not compare. Viet Nam’s income series starts in 1984. A ranking shows position, not cause.
        </p>
      </article>
    </MotionConfig>
  );
}
