import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import CohortChart from "../components/CohortChart";
import { cohort, FIRST_YEAR, LAST_YEAR, RICE_FIRST_YEAR, riceIn } from "../lib/cohort";
import { formatByUnit, latest, valueIn } from "../lib/indicators";

const DEFAULT_YEAR = 1975;
const MINUS = "−";
const signedPct = (p: number) => `${p > 0 ? "+" : p < 0 ? MINUS : ""}${Math.abs(p).toFixed(1)}%`;
const peso = (v: number) => `₱${Math.round(v).toLocaleString("en-US")}`;

type Reading = { value: string; year?: number } | { missing: string } | null;

// The birth and end columns name their year in the header; only the Latest
// column prints a year per cell, because the latest reading varies by measure.
function Cell({ reading, note, showYear }: { reading: Reading; note?: string; showYear: boolean }) {
  if (!reading || "missing" in reading) {
    return <td className="text-ink-muted py-2.5 pr-3 text-right text-xs last:pr-0">{reading?.missing ?? note ?? "not measured"}</td>;
  }
  return (
    <td className="py-2.5 pr-3 text-right whitespace-nowrap last:pr-0">
      {reading.value}
      {showYear && reading.year !== undefined && <span className="text-ink-muted block text-xs sm:ml-1.5 sm:inline">{reading.year}</span>}
    </td>
  );
}

export default function BornPage() {
  const { year: param } = useParams();
  const born = param === undefined ? DEFAULT_YEAR : Number(param);
  const navigate = useNavigate();
  const [draft, setDraft] = useState(String(born));
  // Keep the typed year in step when the address changes another way (back
  // button, a link).
  useEffect(() => setDraft(String(born)), [born]);
  const valid = Number.isInteger(born) && born >= FIRST_YEAR && born <= LAST_YEAR;

  if (!valid) {
    return (
      <section>
        <h1 className="font-serif text-[length:var(--text-xl)]">Not in the ledger</h1>
        <p className="text-ink-secondary mt-2">The ledger covers births from {FIRST_YEAR} to {LAST_YEAR}.</p>
        <Link to={`/born/${DEFAULT_YEAR}`} className="text-accent mt-6 inline-block text-sm underline underline-offset-4">Open {DEFAULT_YEAR}</Link>
      </section>
    );
  }

  const c = cohort(born);
  const go = (y: number) => {
    setDraft(String(y));
    navigate(`/born/${y}`, { replace: true });
  };

  const gdpLatest = latest("gdp_per_capita_const");
  const leLatest = latest("life_expectancy");
  const imrLatest = latest("infant_mortality");
  const cpiLatest = latest("cpi_index_2024");
  const cpiBirth = valueIn("cpi_index_2024", born);

  // A year after the series' last reading is not yet published, which is a
  // different thing from a year the source never measured.
  const read = (column: string, unit: string, year: number): Reading => {
    const v = valueIn(column, year);
    if (v !== null) return { value: formatByUnit(unit, v), year };
    return { missing: year > latest(column).year ? "not yet published" : "not measured" };
  };
  const rice = (year: number): Reading => {
    const v = riceIn(year);
    return v === null ? null : { value: `${v.toFixed(1)} kg`, year };
  };
  const riceNote = `series starts ${RICE_FIRST_YEAR}`;
  const endLabel = c.endAge === 20 ? "Age 20" : `Age ${c.endAge}`;

  const rows: { label: string; detail: string; cells: [Reading, Reading, Reading]; note?: string }[] = [
    {
      label: "Income per person",
      detail: "GDP per capita, constant 2015 US$",
      cells: [
        read("gdp_per_capita_const", "US$", born),
        c.endAge ? read("gdp_per_capita_const", "US$", c.endYear) : null,
        { value: formatByUnit("US$", gdpLatest.value), year: gdpLatest.year },
      ],
    },
    {
      label: "Life expectancy",
      detail: "years, for a baby born that year",
      cells: [read("life_expectancy", "years", born), c.endAge ? read("life_expectancy", "years", c.endYear) : null,
        { value: formatByUnit("years", leLatest.value), year: leLatest.year }],
    },
    {
      label: "Infant mortality",
      detail: "deaths per 1,000 live births",
      cells: [read("infant_mortality", "per 1,000", born), c.endAge ? read("infant_mortality", "per 1,000", c.endYear) : null,
        { value: formatByUnit("per 1,000", imrLatest.value), year: imrLatest.year }],
    },
    {
      label: "What ₱100 of goods costs",
      detail: `goods that cost ₱100 in ${born}`,
      cells: [
        { value: peso(100), year: born },
        c.pesosFor100 === null ? null : { value: peso(c.pesosFor100), year: c.endYear },
        cpiBirth === null ? null : { value: peso((cpiLatest.value / cpiBirth) * 100), year: cpiLatest.year },
      ],
    },
    {
      label: "Rice per day’s minimum wage",
      detail: "kg, NCR",
      cells: [rice(born), c.endAge ? rice(c.endYear) : null, rice(LAST_YEAR)],
      note: riceNote,
    },
  ];

  let sentence: ReactNode;
  if (c.endAge === 0) {
    sentence = <>Born in {born}, the last year on record: there is no childhood in the data yet.</>;
  } else {
    sentence = (
      <>
        Born in {born}, by age {c.endAge} ({c.endYear}) income per person was{" "}
        <strong className="text-ink font-semibold">{c.gdpChangePct === null ? "unmeasured" : `${signedPct(c.gdpChangePct)}`}</strong>{" "}
        against the birth year. It shrank in {c.shrinkYears} of {c.growthReadings} years
        {c.inflationMean !== null && <>, and prices rose {c.inflationMean.toFixed(1)}% a year on average</>}.
      </>
    );
  }

  return (
    <article>
      <p className="text-ink-secondary text-xs tracking-widest uppercase">Born in</p>
      <h1 className="font-serif sr-only">Born in {born}</h1>

      <div className="mt-3 flex flex-wrap items-center gap-4">
        <button type="button" onClick={() => go(born - 1)} disabled={born === FIRST_YEAR}
          aria-label={`Born a year earlier, ${born - 1}`} className="text-ink-secondary hover:text-accent text-sm disabled:invisible">◀</button>
        <form onSubmit={(e) => { e.preventDefault(); const y = Number(draft); if (Number.isInteger(y) && y >= FIRST_YEAR && y <= LAST_YEAR) go(y); }}>
          <label>
            <span className="sr-only">Birth year, {FIRST_YEAR} to {LAST_YEAR}</span>
            <input
              inputMode="numeric"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                const y = Number(e.target.value);
                if (/^\d{4}$/.test(e.target.value) && y >= FIRST_YEAR && y <= LAST_YEAR) navigate(`/born/${y}`, { replace: true });
              }}
              className="font-serif border-rule focus:border-accent w-[4.2ch] border-b-2 bg-transparent text-[length:var(--text-2xl)] leading-none tabular-nums outline-none"
            />
          </label>
        </form>
        <button type="button" onClick={() => go(born + 1)} disabled={born === LAST_YEAR}
          aria-label={`Born a year later, ${born + 1}`} className="text-ink-secondary hover:text-accent text-sm disabled:invisible">▶</button>
        <span className="text-ink-muted text-xs">Type any year, {FIRST_YEAR}–{LAST_YEAR}</span>
      </div>

      <p className="font-serif text-ink-secondary mt-6 max-w-3xl min-h-[3.5rem] text-[length:var(--text-lg)]">{sentence}</p>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_1fr]">
        <table className="w-full table-fixed self-start border-collapse text-sm tabular-nums" style={{ borderTop: "var(--rule-double)", borderBottom: "var(--rule-double)" }}>
          <colgroup>
            <col className="w-[46%]" />
            <col className="w-[18%]" />
            <col className="w-[18%]" />
            <col className="w-[18%]" />
          </colgroup>
          <thead>
            <tr className="text-ink-secondary text-left text-xs" style={{ borderBottom: "var(--rule-dotted)" }}>
              <th scope="col" className="py-2 pr-3 font-normal">Measure</th>
              <th scope="col" className="py-2 pr-3 text-right font-normal">At birth <span className="text-ink-muted block">{born}</span></th>
              <th scope="col" className="py-2 pr-3 text-right font-normal">{endLabel} <span className="text-ink-muted block">{c.endYear}</span></th>
              <th scope="col" className="py-2 text-right font-normal">Latest</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="h-14 align-middle" style={{ borderBottom: "var(--rule-hair)" }}>
                <th scope="row" className="py-2.5 pr-3 text-left font-normal">
                  {r.label}
                  <span className="text-ink-muted block text-xs">{r.detail}</span>
                </th>
                {r.cells.map((cell, i) => <Cell key={i} reading={cell} note={r.note} showYear={i === 2} />)}
              </tr>
            ))}
          </tbody>
        </table>

        <figure>
          <CohortChart born={born} />
          <figcaption className="text-ink-muted mt-2 text-xs">
            Income per person from birth (= 100) to age 20. Faint lines: the four cohorts the analysis notebook follows.
          </figcaption>
        </figure>
      </div>

      <p className="text-ink-muted mt-6 max-w-3xl text-xs">
        National averages for everyone alive in each year, not the lives of people born in {born}. Life expectancy is for a
        baby born in the year shown, not this cohort’s own lifespan. Rice covers NCR minimum-wage earners only.
      </p>
    </article>
  );
}
