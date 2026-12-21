import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import kpisJson from "../data/kpis.json";
import annotationsJson from "../data/annotations.json";
import type { Annotation, Kpi } from "../data/types";
import KpiChart from "../components/KpiChart";
import YearContextStrip from "../components/YearContextStrip";
import { formatValue, VERDICT_LABEL } from "../lib/format";
import { useYearKeys } from "../lib/useYearKeys";

const KPIS = kpisJson as Kpi[];
const ANNOTATIONS = annotationsJson as Annotation[];
const MINUS = "−";

function pct(from: number, to: number) {
  const p = (to / from - 1) * 100;
  return `${p > 0 ? "+" : p < 0 ? MINUS : ""}${Math.abs(p).toFixed(1)}%`;
}

export default function KpiPage() {
  const { id } = useParams();
  const kpi = KPIS.find((k) => k.id === id);
  if (!kpi) {
    return (
      <section>
        <h1 className="font-serif text-[length:var(--text-xl)]">Not in the ledger</h1>
        <p className="text-ink-secondary mt-2">There is no measure called “{id}”.</p>
        <Link to="/" className="text-accent mt-6 inline-block text-sm underline underline-offset-4">Back to the ledger</Link>
      </section>
    );
  }
  // Keyed, so moving between measures starts each at its latest reading.
  return <KpiView key={kpi.id} kpi={kpi} />;
}

function KpiView({ kpi }: { kpi: Kpi }) {
  const series = kpi.series;
  const [selected, setSelected] = useState(series[series.length - 1]);

  useYearKeys({
    onStep: (delta) =>
      setSelected((cur) => {
        const idx = series.findIndex((p) => p.year === cur.year);
        const next = Math.min(series.length - 1, Math.max(0, idx + delta));
        return series[next];
      }),
  });

  // Keep the selected row visible inside the scroll box. Only the box scrolls:
  // scrollIntoView could also move the page, which on load would jump down.
  const tableBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = tableBox.current;
    const row = box?.querySelector<HTMLElement>(`tr[data-year="${selected.year}"]`);
    if (!box || !row) return;
    const top = row.offsetTop - box.clientHeight / 2 + row.offsetHeight / 2;
    box.scrollTop = Math.max(0, top);
  }, [selected]);
  const format = useCallback((v: number) => formatValue(kpi, v), [kpi]);
  const i = series.findIndex((p) => p.year === selected.year);
  // Readings on either side of a basis change (Gini: consumption to income in
  // 2000) do not compare, so every comparison stays inside one basis.
  const basis = (year: number) => (kpi.since && year < kpi.since ? "before" : "after");
  const sameBasis = series.filter((p) => basis(p.year) === basis(selected.year));
  const first = sameBasis[0];
  const previous = i > 0 && basis(series[i - 1].year) === basis(selected.year) ? series[i - 1] : null;
  const v = VERDICT_LABEL[kpi.verdict];

  return (
    <article>
      <Link to="/" className="text-ink-secondary hover:text-accent text-sm">← Ledger</Link>
      <h1 className="font-serif mt-3 text-[length:var(--text-xl)] leading-tight">{kpi.kpi}</h1>
      <p className="text-ink-secondary mt-1 text-sm">
        {kpi.unit} · {kpi.better} is better ·{" "}
        <span className="text-ink font-medium"><span aria-hidden="true">{v.glyph} </span>{v.word}</span>
      </p>

      {kpi.id === "gini" && (
        <p className="border-accent text-ink-secondary mt-4 max-w-3xl border-l-2 pl-3 text-sm">
          Readings before {kpi.since} measure how evenly households spend; later ones measure how
          evenly they earn. Hollow dots mark the earlier basis, and the verdict uses {kpi.since}{" "}
          onward only.
        </p>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_16rem]">
        <div className="min-w-0">
          <KpiChart
            series={series}
            since={kpi.since}
            recentStart={kpi.recent.start}
            annotations={ANNOTATIONS.filter((a) => a.chart === `kpi:${kpi.id}`)}
            selected={selected}
            onSelect={setSelected}
            format={format}
            label={kpi.kpi}
          />
          <label className="mt-4 block">
            <span className="sr-only">Year</span>
            <input
              type="range"
              min={0}
              max={series.length - 1}
              value={Math.max(0, i)}
              onChange={(e) => setSelected(series[Number(e.target.value)])}
              className="w-full accent-[var(--accent)]"
            />
            <span className="text-ink-muted flex justify-between text-xs tabular-nums">
              <span>{series[0].year}</span>
              <span className="hidden sm:inline">h / l or ← / → step</span>
              <span>{series[series.length - 1].year}</span>
            </span>
          </label>
          <YearContextStrip year={selected.year} anchor={kpi.column} limit={2} className="mt-4" />
        </div>

        <dl className="self-start text-sm tabular-nums" style={{ borderTop: "var(--rule-double)", borderBottom: "var(--rule-double)" }}>
          <div className="flex justify-between py-2" style={{ borderBottom: "var(--rule-dotted)" }}>
            <dt className="text-ink-secondary">Year</dt>
            <dd className="font-serif text-[length:var(--text-lg)]">{selected.year}</dd>
          </div>
          <div className="flex justify-between py-2" style={{ borderBottom: "var(--rule-hair)" }}>
            <dt className="text-ink-secondary">Reading</dt>
            <dd className="text-ink font-medium">{format(selected.value)}</dd>
          </div>
          <div className="flex justify-between py-2" style={{ borderBottom: "var(--rule-hair)" }}>
            <dt className="text-ink-secondary">vs previous reading</dt>
            <dd>{previous ? <>{pct(previous.value, selected.value)} <span className="text-ink-muted text-xs">{previous.year}</span></> : i > 0 ? <span className="text-ink-muted text-xs">basis changed</span> : "—"}</dd>
          </div>
          <div className="flex justify-between py-2">
            <dt className="text-ink-secondary">vs first reading</dt>
            <dd>{selected.year === first.year ? "—" : <>{pct(first.value, selected.value)} <span className="text-ink-muted text-xs">{first.year}</span></>}</dd>
          </div>
        </dl>
      </div>

      <section className="mt-10 grid gap-10 lg:grid-cols-2">
        <dl className="text-sm">
          <dt className="text-ink-secondary text-xs tracking-widest uppercase">Definition</dt>
          <dd className="mt-1">{kpi.formula}</dd>
          <dt className="text-ink-secondary mt-5 text-xs tracking-widest uppercase">What it cannot show</dt>
          <dd className="mt-1">{kpi.limits}</dd>
          <dt className="text-ink-secondary mt-5 text-xs tracking-widest uppercase">Source</dt>
          <dd className="mt-1 font-mono text-xs">data/processed/{kpi.source} · {kpi.column}</dd>
        </dl>

        <div>
          <h2 className="text-ink-secondary text-xs tracking-widest uppercase">Every reading</h2>
          {/* A scroll box with a pinned header: GDP alone has 66 readings. */}
          <div ref={tableBox} className="mt-2 max-h-[28rem] overflow-y-auto" style={{ borderTop: "var(--rule-double)", borderBottom: "var(--rule-double)" }}>
          <table className="w-full border-collapse text-sm tabular-nums">
            <thead className="bg-paper sticky top-0 z-[1]">
              <tr className="text-ink-secondary text-xs" style={{ borderBottom: "var(--rule-dotted)" }}>
                <th scope="col" className="py-1.5 text-left font-normal">Year</th>
                <th scope="col" className="py-1.5 text-right font-normal">Reading</th>
                <th scope="col" className="py-1.5 text-right font-normal">vs previous</th>
              </tr>
            </thead>
            <tbody>
              {series.map((p, j) => (
                <tr
                  key={p.year}
                  onClick={() => setSelected(p)}
                  aria-selected={p.year === selected.year}
                  data-year={p.year}
                  className={`cursor-pointer ${p.year === selected.year ? "bg-paper-raised text-accent" : "hover:bg-paper-raised"} ${kpi.since && p.year < kpi.since ? "text-ink-muted" : ""}`}
                  style={{ borderBottom: "var(--rule-hair)" }}
                >
                  <td className="py-1">{p.year}</td>
                  <td className="py-1 text-right">{format(p.value)}</td>
                  <td className="text-ink-secondary py-1 text-right">
                    {!j ? "—" : basis(series[j - 1].year) !== basis(p.year) ? <span className="text-ink-muted text-xs">basis changed</span> : pct(series[j - 1].value, p.value)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      </section>
    </article>
  );
}
