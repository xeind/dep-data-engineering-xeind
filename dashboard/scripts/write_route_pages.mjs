// Runs after `vite build`. GitHub Pages has no rewrite rules: an address with
// no file behind it is served 404.html with HTTP status 404. Without this step
// every deep link (/year/1975) would load the app under a 404 status, which
// logs a console error and tells crawlers and link previews the page is gone.
//
// So write a copy of index.html at every real address, which Pages serves
// with status 200, and keep 404.html (also a copy) for addresses that really
// do not exist, where the app shows "Not in the ledger".

import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { PAGES, KPI_PAGE, KPI_IDS, FIRST_YEAR, LAST_YEAR } from "../src/pages.ts";

const DIST = new URL("../dist/", import.meta.url).pathname;
const INDEX = join(DIST, "index.html");

const years = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i);
const addresses = [];

for (const page of [...PAGES, KPI_PAGE]) {
  const [first, param] = page.path.split("/");
  if (!first) continue; // the home page is index.html itself
  if (!param) addresses.push(first);
  else if (param.startsWith(":year")) {
    if (param.endsWith("?")) addresses.push(first);
    addresses.push(...years.map((y) => `${first}/${y}`));
  } else if (param === ":id") addresses.push(...KPI_IDS.map((id) => `${first}/${id}`));
  else throw new Error(`No address list for route "${page.path}". Extend write_route_pages.mjs.`);
}

for (const address of addresses) {
  mkdirSync(join(DIST, address), { recursive: true });
  copyFileSync(INDEX, join(DIST, address, "index.html"));
}
copyFileSync(INDEX, join(DIST, "404.html"));

console.log(`Wrote index.html at ${addresses.length} addresses, plus 404.html.`);
