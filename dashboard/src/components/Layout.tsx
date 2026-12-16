import { NavLink, Outlet, ScrollRestoration } from "react-router";
import { PAGES } from "../pages";
import JumpMenu from "./JumpMenu";
import ThemeToggle from "./ThemeToggle";

export default function Layout() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[var(--page-max)] flex-col px-[var(--gutter)]">
      <header className="pt-6" style={{ borderBottom: "var(--rule-double)" }}>
        <div className="flex items-baseline justify-between gap-4">
          <NavLink to="/" className="font-serif text-lg font-semibold tracking-wide">
            THE LEDGER
          </NavLink>
          <span className="text-ink-secondary hidden text-xs tracking-widest uppercase sm:inline">
            Philippines 1960–2025
          </span>
          <span className="flex gap-2">
            <ThemeToggle />
            <JumpMenu />
          </span>
        </div>
        {/* Primary story navigation: descriptive/representative pages only. */}
        <nav aria-label="Pages" className="-mx-[var(--gutter)] mt-4 overflow-x-auto px-[var(--gutter)] [mask-image:linear-gradient(to_right,black_80%,transparent)] sm:[mask-image:none]">
          <ul className="flex gap-5 pb-3 text-sm whitespace-nowrap">
            {PAGES.filter((p) => p.group === "story").map((page) => (
              <li key={page.href}>
                <NavLink
                  to={page.href.replace(/\/\d+$/, "")}
                  end={page.href === "/"}
                  className={({ isActive }) =>
                    isActive ? "text-accent underline underline-offset-4" : "text-ink-secondary hover:text-ink"
                  }
                >
                  {page.title}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main className="flex-1 py-10">
        <Outlet />
      </main>

      <footer className="text-ink-muted flex flex-wrap items-baseline justify-between gap-4 py-4 text-xs" style={{ borderTop: "var(--rule-double)" }}>
        <span>Sources: World Bank · PSA · NWPC. Rebuilt from the validated pipeline on every deploy.</span>
        <nav aria-label="Technical pages" className="flex items-center gap-4">
          {PAGES.filter((p) => p.group === "technical").map((page) => (
            <NavLink
              key={page.href}
              to={page.href}
              className={({ isActive }) =>
                isActive ? "text-accent underline underline-offset-4" : "text-ink-secondary hover:text-ink"
              }
            >
              {page.title}
            </NavLink>
          ))}
        </nav>
      </footer>
      <ScrollRestoration />
    </div>
  );
}
