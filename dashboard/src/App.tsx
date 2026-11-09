import { lazy, Suspense, type ReactElement } from "react";
import { createBrowserRouter, RouterProvider } from "react-router";
import Layout from "./components/Layout";
import StubPage from "./components/StubPage";
import { KPI_PAGE, PAGES } from "./pages";
import Home from "./views/Home";
import YearPage from "./views/YearPage";

// Heavy pages load on demand, so the front page carries neither Plot nor the
// table library.
const KpiPage = lazy(() => import("./views/KpiPage"));
const DataPage = lazy(() => import("./views/DataPage"));
const MethodPage = lazy(() => import("./views/MethodPage"));
const BornPage = lazy(() => import("./views/BornPage"));
const NeighboursPage = lazy(() => import("./views/NeighboursPage"));
const PresidentsPage = lazy(() => import("./views/PresidentsPage"));
const RicePage = lazy(() => import("./views/RicePage"));
const SqlPage = lazy(() => import("./views/SqlPage"));

const NOT_FOUND = { path: "*", href: "", title: "Not in the ledger", question: "No page lives at this address.", step: "" };

function Loading({ children }: { children: ReactElement }) {
  return <Suspense fallback={<p className="text-ink-muted text-sm">Opening the ledger…</p>}>{children}</Suspense>;
}

// Pages that are built. Every other route shows its stub until its step lands.
const VIEWS: Record<string, ReactElement> = {
  "": <Home />,
  "kpi/:id": <Loading><KpiPage /></Loading>,
  "year/:year?": <YearPage />,
  "born/:year?": <Loading><BornPage /></Loading>,
  neighbours: <Loading><NeighboursPage /></Loading>,
  presidents: <Loading><PresidentsPage /></Loading>,
  rice: <Loading><RicePage /></Loading>,
  data: <Loading><DataPage /></Loading>,
  sql: <Loading><SqlPage /></Loading>,
  method: <Loading><MethodPage /></Loading>,
};

const router = createBrowserRouter(
  [
    {
      element: <Layout />,
      children: [...PAGES, KPI_PAGE, NOT_FOUND].map((page) => {
        const element = VIEWS[page.path] ?? <StubPage page={page} />;
        return page.path === "" ? { index: true, element } : { path: page.path, element };
      }),
    },
  ],
  // GitHub Pages serves the site under /dep-data-engineering-xeind/.
  { basename: import.meta.env.BASE_URL },
);

export default function App() {
  return <RouterProvider router={router} />;
}
