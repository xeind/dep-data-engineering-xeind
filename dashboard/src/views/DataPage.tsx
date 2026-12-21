import { useState } from "react";
import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { DATASETS, type Cell, type Dataset, type Row } from "../lib/datasets";

// Module scope, as TanStack requires: a new features object per render would
// rebuild every row model. Each feature comes before the row model it feeds.
const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
  columnVisibilityFeature,
});
const helper = createColumnHelper<typeof features, Row>();

// Each numeric column prints a fixed number of decimals (the most its data
// carries, at most three) so figures line up on the decimal point.
function decimalsOf(rows: Row[], column: string) {
  let most = 0;
  for (const row of rows) {
    const v = row[column];
    if (typeof v === "number") most = Math.max(most, (String(v).split(".")[1] ?? "").length);
  }
  return Math.min(most, 3);
}

const isText = (rows: Row[], column: string) => rows.some((r) => typeof r[column] === "string");

function formatter(rows: Row[], column: string) {
  if (column === "year" || isText(rows, column)) return (v: Cell) => String(v);
  const d = decimalsOf(rows, column);
  const nf = new Intl.NumberFormat("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  return (v: Cell) => nf.format(v as number);
}

function show(format: (v: Cell) => string, value: Cell) {
  if (value === null) return <span className="text-ink-muted">—</span>;
  return format(value);
}

// Text columns sit flush left, numbers flush right.
const TEXT_COLUMNS = new Set(DATASETS.flatMap((d) => d.columns.filter((c) => isText(d.rows, c))));

// Columns per dataset, built once.
const COLUMNS = Object.fromEntries(
  DATASETS.map((d) => [
    d.id,
    helper.columns(
      d.columns.map((c) => {
        const format = formatter(d.rows, c);
        // Missing values arrive as JSON null; sortUndefined only catches
        // undefined, so convert, or nulls would sort as values.
        return helper.accessor((row) => row[c] ?? undefined, {
          id: c,
          header: c,
          sortUndefined: "last",
          cell: (info) => show(format, (info.getValue() as Cell | undefined) ?? null),
        });
      }),
    ),
  ]),
);

export default function DataPage() {
  const [active, setActive] = useState(DATASETS[0].id);
  const dataset = DATASETS.find((d) => d.id === active)!;
  return (
    <article>
      <h1 className="font-serif text-[length:var(--text-xl)]">The data</h1>
      <p className="font-serif text-ink-secondary mt-2 max-w-3xl text-[length:var(--text-lg)]">
        Every processed table, exactly as the pipeline writes it. Search, sort, hide columns, or download the CSV.
      </p>

      <div role="tablist" aria-label="Dataset" className="mt-8 flex flex-wrap gap-2">
        {DATASETS.map((d) => (
          <button
            key={d.id}
            role="tab"
            aria-selected={d.id === active}
            onClick={() => setActive(d.id)}
            className={`rounded border px-3 py-1.5 text-sm ${d.id === active ? "border-ink bg-ink text-paper" : "border-rule text-ink-secondary hover:text-ink"}`}
          >
            {d.title}
          </button>
        ))}
      </div>

      {/* Keyed: each dataset gets a fresh table, so search and sorting reset. */}
      <DatasetTable key={dataset.id} dataset={dataset} />
    </article>
  );
}

function DatasetTable({ dataset }: { dataset: Dataset }) {
  const table = useTable({
    features,
    columns: COLUMNS[dataset.id],
    data: dataset.rows,
    getColumnCanGlobalFilter: () => true,
    globalFilterFn: (row, columnId, query: string) =>
      String(row.getValue(columnId) ?? "").toLowerCase().includes(query.toLowerCase()),
  });
  const search = (table.state.globalFilter as string | undefined) ?? "";
  const rows = table.getRowModel().rows;
  const allColumns = table.getAllLeafColumns();
  const hidden = allColumns.filter((c) => !c.getIsVisible()).length;

  return (
    <section className="mt-4">
      <p className="text-ink-secondary text-sm">{dataset.note}</p>

      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          <span className="text-ink-secondary">Search</span>
          <input
            type="search"
            value={search}
            onChange={(e) => table.setGlobalFilter(e.target.value)}
            placeholder="a year, a country, a value"
            className="border-rule bg-paper-raised w-56 rounded border px-2 py-1"
          />
        </label>

        <details className="relative">
          <summary className="border-rule text-ink-secondary hover:text-ink cursor-pointer list-none rounded border px-2 py-1">
            Columns {hidden ? `(${allColumns.length - hidden} of ${allColumns.length})` : `(${allColumns.length})`}
          </summary>
          <div className="bg-paper-raised border-rule absolute z-10 mt-1 max-h-80 w-72 overflow-y-auto rounded border p-2 shadow-sm">
            {allColumns.map((column) => (
              <label key={column.id} className="flex items-center gap-2 py-0.5 font-mono text-xs">
                <input type="checkbox" checked={column.getIsVisible()} onChange={column.getToggleVisibilityHandler()} />
                {column.id}
              </label>
            ))}
          </div>
        </details>

        <a
          href={`${import.meta.env.BASE_URL}data/${dataset.file}`}
          download
          className="text-accent underline underline-offset-4"
        >
          Download {dataset.file}
        </a>
        <span className="text-ink-muted ml-auto text-xs tabular-nums">
          {rows.length} of {dataset.rows.length} rows{allColumns.length - hidden > 6 ? " · scroll sideways →" : ""}
        </span>
      </div>

      <div className="mt-3 max-h-[70vh] overflow-auto" style={{ borderTop: "var(--rule-double)", borderBottom: "var(--rule-double)" }}>
        <table className="w-full border-collapse font-mono text-xs tabular-nums">
          <thead className="bg-paper sticky top-0 z-[1]">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id} style={{ borderBottom: "var(--rule-dotted)" }}>
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"}
                      className={`text-ink-secondary px-2 py-2 font-normal whitespace-nowrap first:sticky first:left-0 first:z-[2] first:bg-paper first:shadow-[4px_0_6px_-4px_rgba(20,33,61,0.18)] ${TEXT_COLUMNS.has(header.column.id) ? "text-left" : "text-right"}`}
                    >
                      <button type="button" onClick={header.column.getToggleSortingHandler()} className="hover:text-ink">
                        <table.FlexRender header={header} />
                        <span aria-hidden="true" className="ml-1 inline-block w-2">{sorted === "asc" ? "▲" : sorted === "desc" ? "▼" : ""}</span>
                      </button>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="hover:bg-paper-raised" style={{ borderBottom: "var(--rule-hair)" }}>
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className={`px-2 py-1 whitespace-nowrap first:sticky first:left-0 first:bg-paper first:shadow-[4px_0_6px_-4px_rgba(20,33,61,0.18)] ${TEXT_COLUMNS.has(cell.column.id) ? "text-left" : "text-right"}`}>
                    <table.FlexRender cell={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="text-ink-muted p-4 text-sm">No row contains “{search}”.</p>}
      </div>
      <p className="text-ink-muted mt-2 text-xs">— means the source did not measure that value; the data page never fills gaps. Each column shows the decimals its data carries, at most three; the CSV keeps full precision.</p>
    </section>
  );
}
