// The attribute lets Node scripts (write_route_pages.mjs) import this file too.
import kpis from "./data/kpis.json" with { type: "json" };

// Every page on the site, in navigation order. The header, the jump menu and
// the router all read this list, so a page is added in one place.
export type PageEntry = {
  path: string;   // router path, relative to the base URL
  href: string;   // where a link to the page goes
  title: string;
  question: string; // the audience question the page answers
  step: string;     // build-log step that fills the page
  group?: "story" | "technical";
};

export const PAGES: PageEntry[] = [
  { path: "", href: "/", title: "Ledger", question: "Did life get better, in one sentence?", step: "1.2", group: "story" },
  { path: "year/:year?", href: "/year/1975", title: "Year", question: "Was my youth really easier?", step: "1.4", group: "story" },
  { path: "born/:year?", href: "/born/1975", title: "Born", question: "How did my generation fare?", step: "2.2", group: "story" },
  { path: "neighbours", href: "/neighbours", title: "Neighbours", question: "Is home falling behind?", step: "2.3", group: "story" },
  { path: "presidents", href: "/presidents", title: "Presidents", question: "What changed during each term?", step: "2.4", group: "story" },
  { path: "rice", href: "/rice", title: "Rice", question: "What does a day’s wage buy?", step: "2.5", group: "story" },
  { path: "data", href: "/data", title: "Data", question: "What exactly is in the dataset?", step: "1.5", group: "technical" },
  { path: "sql", href: "/sql", title: "SQL", question: "Can I check the numbers myself?", step: "3.1", group: "technical" },
  { path: "method", href: "/method", title: "Method", question: "Where does every number come from?", step: "1.6", group: "technical" },
];

// Years a /year/ or /born/ address can name.
export const FIRST_YEAR = 1960;
export const LAST_YEAR = 2025;

// One per front-page KPI, as the pipeline exports them.
export const KPI_IDS: string[] = kpis.map((k: { id: string }) => k.id);

// Reached from a row on the front page, not from the header.
export const KPI_PAGE: PageEntry = {
  path: "kpi/:id", href: "/kpi/gdp", title: "KPI", question: "When did it get better, and when did it stall?", step: "1.3", group: "story",
};
