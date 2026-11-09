import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { PAGES } from "../pages";

// Placeholder for the ⌘K palette (step 3.2): a dialog listing every page.
export default function JumpMenu() {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        dialog.current?.showModal();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className="text-ink-secondary hover:text-ink border-rule rounded border px-2 py-1 text-xs"
        aria-keyshortcuts="Meta+K Control+K"
      >
        Jump ⌘K
      </button>
      <dialog
        ref={dialog}
        className="bg-paper-raised text-ink m-auto w-[min(28rem,90vw)] rounded p-4 backdrop:bg-black/30"
        onClick={(event) => event.target === dialog.current && dialog.current?.close()}
      >
        <p className="text-ink-secondary mb-2 text-xs tracking-widest uppercase">Jump to</p>
        <ul>
          {PAGES.map((page) => (
            <li key={page.href} style={{ borderTop: "var(--rule-dotted)" }}>
              <Link to={page.href} onClick={() => dialog.current?.close()} className="hover:text-accent block py-2">
                {page.title}
                <span className="text-ink-muted ml-2 text-xs">{page.question}</span>
              </Link>
            </li>
          ))}
        </ul>
      </dialog>
    </>
  );
}
