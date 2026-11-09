import { useEffect, useRef, useState } from "react";
import initSqlJs, { type Database } from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm-browser.wasm?url";
import queriesJson from "../data/queries.json";

type Cell = string | number | null;
type Query = { file: string; question: string; sql: string; columns: string[]; rows: Cell[][] };
type Result = { columns: string[]; rows: Cell[][]; ms: number } | { error: string };

const QUERIES = queriesJson as Query[];

/** The SQL without its leading comment block (the question is shown above it). */
const body = (sql: string) => sql.split("\n").filter((line, i, all) => !(line.startsWith("--") && all.slice(0, i).every((l) => l.startsWith("--") || !l.trim()))).join("\n").trim();
const title = (file: string) => file.replace(/^sql\/\d+_/, "").replace(/\.sql$/, "").replaceAll("_", " ");

// The pipeline writes JSON to 10 significant digits, so compare numbers with a
// small tolerance and everything else exactly.
function sameResult(a: { columns: string[]; rows: Cell[][] }, b: { columns: string[]; rows: Cell[][] }) {
  if (a.columns.join() !== b.columns.join() || a.rows.length !== b.rows.length) return false;
  return a.rows.every((row, i) =>
    row.every((v, j) => {
      const w = b.rows[i][j];
      if (typeof v === "number" && typeof w === "number") return Math.abs(v - w) <= 1e-6 * Math.max(1, Math.abs(w));
      return v === w;
    }),
  );
}

let databasePromise: Promise<Database> | null = null;
function openDatabase() {
  // One download per visit, whichever query runs first.
  databasePromise ??= (async () => {
    const [SQL, file] = await Promise.all([
      initSqlJs({ locateFile: () => wasmUrl }),
      fetch(`${import.meta.env.BASE_URL}data/ledger.sqlite`).then((r) => {
        if (!r.ok) throw new Error(`ledger.sqlite: HTTP ${r.status}`);
        return r.arrayBuffer();
      }),
    ]);
    return new SQL.Database(new Uint8Array(file));
  })();
  return databasePromise;
}

export default function SqlPage() {
  const [index, setIndex] = useState(0);
  const query = QUERIES[index];
  const [text, setText] = useState(body(query.sql));
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  const ran = useRef<string>("");

  async function run(sql: string) {
    ran.current = sql;
    try {
      const db = await openDatabase();
      const start = performance.now();
      const out = db.exec(sql);
      const ms = performance.now() - start;
      const last = out[out.length - 1];
      setResult({ columns: last?.columns ?? [], rows: (last?.values ?? []) as Cell[][], ms });
    } catch (e) {
      // A visitor's typo is expected here: show it on the page, never in the console.
      setResult({ error: e instanceof Error ? e.message : String(e) });
    } finally {
      setLoading(false);
    }
  }

  // Run each query as it is picked, so the page opens on a real result.
  useEffect(() => {
    const sql = body(QUERIES[index].sql);
    setText(sql);
    void run(sql);
  }, [index]);

  const edited = text.trim() !== body(query.sql);
  const unchangedRun = ran.current === body(query.sql);
  const matches = result && !("error" in result) && unchangedRun ? sameResult(result, query) : null;

  return (
    <article>
      <h1 className="font-serif text-[length:var(--text-xl)]">SQL</h1>
      <p className="font-serif text-ink-secondary mt-2 max-w-3xl text-[length:var(--text-lg)]">
        The five questions this project asks in SQL, run in your browser on the same SQLite database the pipeline builds.
        Edit any of them, or write your own.
      </p>

      <div role="tablist" aria-label="Query" className="mt-8 flex flex-wrap gap-2">
        {QUERIES.map((q, i) => (
          <button key={q.file} role="tab" aria-selected={i === index} onClick={() => setIndex(i)}
            className={`rounded border px-3 py-1.5 text-sm capitalize ${i === index ? "border-ink bg-ink text-paper" : "border-rule text-ink-secondary hover:text-ink"}`}>
            {String(i + 1).padStart(2, "0")} {title(q.file)}
          </button>
        ))}
      </div>

      {/* Editor above, result below at full width: results run to seven columns. */}
      <div className="mt-6 grid gap-8">
        {/* min-w-0: a grid item otherwise grows to its widest content and the page scrolls sideways. */}
        <section className="min-w-0">
          <pre className="text-ink-secondary max-w-3xl text-sm whitespace-pre-wrap font-sans">{query.question}</pre>
          <label className="mt-4 block">
            <span className="text-ink-secondary flex justify-between text-xs">
              <span className="font-mono">{query.file}</span>{edited && <span className="text-accent">edited</span>}
            </span>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void run(text); } }}
              spellCheck={false}
              wrap="off"
              rows={Math.min(22, text.split("\n").length + 1)}
              className="border-rule bg-paper-raised mt-1 w-full rounded border p-3 font-mono text-xs leading-relaxed"
            />
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
            <button type="button" onClick={() => void run(text)} className="border-ink text-ink hover:bg-ink hover:text-paper rounded border px-3 py-1">
              Run <span className="text-ink-muted text-xs">⌘↵</span>
            </button>
            {edited && (
              <button type="button" onClick={() => { const sql = body(query.sql); setText(sql); void run(sql); }} className="text-ink-secondary hover:text-ink text-xs underline underline-offset-4">
                Restore the original
              </button>
            )}
          </div>
          <p className="text-ink-muted mt-4 text-xs">
            Tables: <code className="font-mono">indicators</code> (one row per year, 1960–2025) and{" "}
            <code className="font-mono">presidencies</code> (president, start_year, end_year). SQLite dialect, as in{" "}
            <code className="font-mono">scripts/query.py</code>.
          </p>
        </section>

        <section aria-live="polite" className="min-w-0">
          {loading && !result && <p className="text-ink-muted text-sm">Opening the database…</p>}
          {result && "error" in result && (
            <p className="text-accent border-accent border-l-2 pl-3 font-mono text-xs">{result.error}</p>
          )}
          {result && !("error" in result) && (
            <>
              <p className="text-ink-secondary text-xs tabular-nums">
                {result.rows.length} row{result.rows.length === 1 ? "" : "s"} · {result.ms.toFixed(1)} ms
                {matches === true && <> · <span className="text-ink">✓ matches output/query-results.md</span></>}
                {matches === false && <> · <span className="text-accent">✗ differs from output/query-results.md</span></>}
                {matches === null && <> · your own query</>}
              </p>
              <div className="mt-2 max-h-[32rem] overflow-auto" style={{ borderTop: "var(--rule-double)", borderBottom: "var(--rule-double)" }}>
                <table className="w-full border-collapse font-mono text-xs tabular-nums">
                  <thead className="bg-paper sticky top-0">
                    <tr style={{ borderBottom: "var(--rule-dotted)" }}>
                      {result.columns.map((c) => <th key={c} scope="col" className="text-ink-secondary px-2 py-1.5 text-right font-normal whitespace-nowrap first:text-left">{c}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {result.rows.map((row, i) => (
                      <tr key={i} style={{ borderBottom: "var(--rule-hair)" }}>
                        {row.map((v, j) => (
                          <td key={j} className="px-2 py-1 text-right whitespace-nowrap first:text-left">
                            {v === null ? <span className="text-ink-muted">—</span> : String(v)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>
    </article>
  );
}
