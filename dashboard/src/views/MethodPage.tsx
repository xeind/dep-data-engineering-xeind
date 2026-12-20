import checksJson from "../data/checks.json";
import pipelineJson from "../data/pipeline.json";
import sourcesJson from "../data/sources.json";
import limitationsJson from "../data/limitations.json";

type CheckRun = { pipeline: string; script: string; exit_code: number; checks: { name: string; passed: boolean; detail: string | null }[] };
type Sources = {
  world_bank: { code: string; column: string; label: string; unit: string; first_year: number; last_year: number; years: number; url: string }[];
  peers: { countries: Record<string, string>; indicators: string[] };
  psa_rice: { series: string; name: string; url: string }[];
  nwpc_wage_orders: { url: string };
  year_events: { count: number; wikipedia_count: number; file: string };
};
type Limits = { heading: string; items: { title: string; text: string }[] }[];

const CHECKS = checksJson as CheckRun[];
const PIPELINE = pipelineJson as { command: string; pipelines: Record<string, string[]> };
const SOURCES = sourcesJson as Sources;
const LIMITS = limitationsJson as Limits;

const TOTAL = CHECKS.reduce((n, run) => n + run.checks.length, 0);
const PASSED = CHECKS.reduce((n, run) => n + run.checks.filter((c) => c.passed).length, 0);
const SCRIPTS = Object.values(PIPELINE.pipelines).flat();
const STEPS = SCRIPTS.length;
const INGEST_STEPS = SCRIPTS.filter((s) => s.startsWith("ingest")).length;

const STAGE = (script: string) =>
  script.startsWith("ingest") ? "ingest" : script.startsWith("transform") ? "transform" : script.startsWith("validate") ? "validate" : script.startsWith("export") ? "export" : "query";

const H2 = "text-ink-secondary mt-14 text-xs tracking-widest uppercase";
const TABLE_RULES = { borderTop: "var(--rule-double)", borderBottom: "var(--rule-double)" };

export default function MethodPage() {
  return (
    <article>
      <h1 className="font-serif text-[length:var(--text-xl)]">Method</h1>
      <p className="font-serif text-ink-secondary mt-2 max-w-3xl text-[length:var(--text-lg)]">
        Every number on this site comes from {Object.keys(PIPELINE.pipelines).length - 1} pipelines and passes {TOTAL} checks
        before it is published. A failed check stops the deploy.
      </p>

      <h2 className={H2}>The pipeline</h2>
      <p className="text-ink-secondary mt-2 text-sm">
        One command runs all {STEPS} steps in order: <code className="bg-paper-raised rounded px-1.5 py-0.5 font-mono text-xs">{PIPELINE.command}</code>
      </p>
      <ol className="mt-4 text-sm" style={TABLE_RULES}>
        {Object.entries(PIPELINE.pipelines).map(([name, scripts]) => (
          <li key={name} className="grid gap-2 py-3 sm:grid-cols-[8rem_1fr]" style={{ borderBottom: "var(--rule-hair)" }}>
            <span className="text-ink font-medium">{name}</span>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs">
              {scripts.map((s, i) => (
                <span key={s} className="flex items-center gap-2">
                  {i > 0 && <span aria-hidden="true" className="text-ink-muted">→</span>}
                  <span className="border-rule bg-paper-raised rounded border px-1.5 py-0.5" title={STAGE(s)}>{s}</span>
                </span>
              ))}
              {name === "dashboard" && <><span aria-hidden="true" className="text-ink-muted">→</span><span className="text-accent">this site</span></>}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-ink-muted mt-2 text-xs tabular-nums">
        The {INGEST_STEPS} ingest steps call the World Bank API, PSA OpenSTAT and the NWPC. With <code className="font-mono">--offline</code> they
        are skipped and the other {STEPS - INGEST_STEPS} steps rebuild everything from the saved raw files; the deploy runs it that way.
      </p>

      <h2 className={H2}>Validation checks</h2>
      <p className="text-ink-secondary mt-2 text-sm tabular-nums">
        {PASSED} of {TOTAL} checks passed in the run that built this page.
      </p>
      <div className="mt-4" style={TABLE_RULES}>
        {CHECKS.map((run) => {
          const ok = run.checks.filter((c) => c.passed).length;
          return (
            <details key={run.script} className="py-2" style={{ borderBottom: "var(--rule-hair)" }}>
              <summary className="hover:text-accent flex cursor-pointer items-baseline justify-between gap-4 text-sm">
                <span><span className="font-mono text-xs">{run.script}</span> <span className="text-ink-muted text-xs">({run.pipeline})</span></span>
                <span className="tabular-nums">{ok === run.checks.length ? "✓" : "✗"} {ok}/{run.checks.length}</span>
              </summary>
              <ul className="mt-2 mb-1 text-sm">
                {run.checks.map((c) => (
                  <li key={c.name} className="flex gap-3 py-1" style={{ borderTop: "var(--rule-dotted)" }}>
                    <span aria-label={c.passed ? "passed" : "failed"} className={`w-10 shrink-0 font-mono text-xs ${c.passed ? "text-ink-secondary" : "text-accent"}`}>
                      {c.passed ? "PASS" : "FAIL"}
                    </span>
                    <span>
                      {c.name}
                      {c.detail && <span className="text-ink-muted block text-xs">{c.detail}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>

      <h2 className={H2}>Sources</h2>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-sm tabular-nums" style={TABLE_RULES}>
          <thead>
            <tr className="text-ink-secondary text-left text-xs" style={{ borderBottom: "var(--rule-dotted)" }}>
              <th scope="col" className="py-2 pr-4 font-normal">World Bank series</th>
              <th scope="col" className="py-2 pr-4 font-normal">Code</th>
              <th scope="col" className="py-2 text-right font-normal">Coverage</th>
            </tr>
          </thead>
          <tbody>
            {SOURCES.world_bank.map((s) => (
              <tr key={s.code} style={{ borderBottom: "var(--rule-hair)" }}>
                <td className="py-1.5 pr-4">{s.label}</td>
                <td className="py-1.5 pr-4"><a href={s.url} className="text-accent font-mono text-xs underline-offset-4 hover:underline">{s.code}</a></td>
                <td className="py-1.5 text-right whitespace-nowrap">{s.first_year}–{s.last_year} <span className="text-ink-muted text-xs">({s.years} yrs)</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-4 space-y-1 text-sm">
        <li>
          <span className="text-ink-secondary">Peers:</span> the same World Bank API for {Object.values(SOURCES.peers.countries).join(", ")}, on {SOURCES.peers.indicators.length} series.
        </li>
        {SOURCES.psa_rice.map((r) => (
          <li key={r.series}>
            <span className="text-ink-secondary">Rice prices:</span> PSA OpenSTAT, {r.name}{" "}
            <a href={r.url} className="text-accent font-mono text-xs underline-offset-4 hover:underline">{r.series}</a>
          </li>
        ))}
        <li>
          <span className="text-ink-secondary">Minimum wage:</span> NWPC wage orders,{" "}
          <a href={SOURCES.nwpc_wage_orders.url} className="text-accent underline-offset-4 hover:underline">summary PDF</a>, transcribed by hand with page references.
        </li>
        <li>
          <span className="text-ink-secondary">Year events:</span> {SOURCES.year_events.count} contextual notes in{" "}
          <code className="font-mono text-xs">{SOURCES.year_events.file}</code> ({SOURCES.year_events.wikipedia_count} citing Wikipedia under{" "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/" className="text-accent underline-offset-4 hover:underline">CC BY-SA 4.0</a>, the rest news and official records). Display only; not used in any KPI or SQL result.
        </li>
      </ul>

      {LIMITS.map((section) => (
        <section key={section.heading}>
          <h2 className={H2}>{section.heading}</h2>
          <dl className="mt-4 grid max-w-4xl gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
            {section.items.map((item) => (
              <div key={item.title}>
                <dt className="text-ink font-medium">{item.title}</dt>
                <dd className="text-ink-secondary mt-0.5">{item.text}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <p className="text-ink-muted mt-6 text-xs">From docs/LIMITATIONS.md in the repository, copied by the pipeline at build time.</p>
    </article>
  );
}
