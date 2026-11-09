// Load every page of the built site the way GitHub Pages serves it, and fail
// on any console error, page error, or horizontal overflow.
//
//   npm run build && npm run check
//
// Pages has no rewrite rules: a path with no file behind it gets 404.html with
// status 404. This server copies that behaviour, so the check proves every
// real address returns 200 (see write_route_pages.mjs) and an unknown one
// still returns a true 404 that shows "Not in the ledger".
//
// Screenshots (375 px and 1440 px per page) go to $TMPDIR/ledger-check/.
// Set CHECK_BROWSER_CHANNEL="" to use Playwright's bundled Chromium instead of
// the installed Chrome.

import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { existsSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { tmpdir } from "node:os";
import { chromium } from "playwright";
import { PAGES, KPI_IDS } from "../src/pages.ts";

const BASE = "/dep-data-engineering-xeind";
const DIST = new URL("../dist/", import.meta.url).pathname;
const SHOTS = join(tmpdir(), "ledger-check");
const WIDTHS = [375, 1440];
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json", ".wasm": "application/wasm", ".csv": "text/csv" };

const NOT_FOUND = "/no-such-page";
const ROUTES = [...PAGES.map((p) => p.href), ...KPI_IDS.map((id) => `/kpi/${id}`), "/year", NOT_FOUND];

function serve(req, res) {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (!path.startsWith(BASE)) return send(res, 404, join(DIST, "404.html"));
  let file = join(DIST, path.slice(BASE.length));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  if (existsSync(file)) return send(res, 200, file);
  return send(res, 404, join(DIST, "404.html"));
}

async function send(res, status, file) {
  res.writeHead(status, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  res.end(await readFile(file));
}

if (!existsSync(join(DIST, "404.html"))) {
  console.error("dist/404.html is missing. Run: npm run build");
  process.exit(1);
}

const server = createServer(serve).listen(0);
const origin = `http://localhost:${server.address().port}${BASE}`;
await mkdir(SHOTS, { recursive: true });

const channel = process.env.CHECK_BROWSER_CHANNEL ?? "chrome";
const browser = await chromium.launch(channel ? { channel } : {});
const failures = [];

for (const width of WIDTHS) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  let errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));

  for (const route of ROUTES) {
    errors = [];
    const response = await page.goto(origin + route, { waitUntil: "networkidle" });
    const status = response.status();
    const expected = route === NOT_FOUND ? 404 : 200;
    // The browser logs the document's own 404 as a console error; for the
    // not-found address that 404 is the point, so drop that one message.
    if (route === NOT_FOUND) errors = errors.filter((e) => !e.includes("status of 404"));
    const heading = await page.locator("main h1").first().textContent({ timeout: 5000 }).catch(() => null);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    const name = (route === "/" ? "home" : route.slice(1).replaceAll("/", "-")) + `-${width}.png`;
    await page.screenshot({ path: join(SHOTS, name), fullPage: true });

    const problems = [...errors];
    if (status !== expected) problems.push(`HTTP ${status}, expected ${expected}`);
    if (!heading) problems.push("no <h1> in <main>");
    if (overflow) problems.push("page scrolls sideways");
    console.log(`${problems.length ? "FAIL" : "PASS"}  ${String(width).padStart(4)}  ${status}  ${route.padEnd(16)} ${heading ?? ""}`);
    for (const p of problems) console.log(`        ${p}`);
    if (problems.length) failures.push(`${width} ${route}`);
  }
  await page.close();
}

await browser.close();
server.close();
console.log(`\n${failures.length ? `${failures.length} failed` : "All pages passed"}. Screenshots: ${SHOTS}`);
process.exit(failures.length ? 1 : 0);
