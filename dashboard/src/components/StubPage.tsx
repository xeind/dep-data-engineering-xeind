import { Link } from "react-router";
import type { PageEntry } from "../pages";

// Stands in for a page until its build-log step fills it. Without a step it
// is the not-found page, so it offers the way back instead.
export default function StubPage({ page }: { page: PageEntry }) {
  return (
    <section>
      <h1 className="font-serif text-[length:var(--text-xl)]">{page.title}</h1>
      <p className="font-serif text-ink-secondary mt-2 text-[length:var(--text-lg)]">{page.question}</p>
      {page.step ? (
        <p className="text-ink-muted mt-6 text-xs">Built in step {page.step}.</p>
      ) : (
        <Link to="/" className="text-accent mt-6 inline-block text-sm underline underline-offset-4">
          Back to the ledger
        </Link>
      )}
    </section>
  );
}
