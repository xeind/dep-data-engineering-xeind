import { useEffect, useState } from "react";

// Light "paper" or dark "night ink". With no saved choice the site follows the
// system setting (tokens.css); a click saves an explicit choice. index.html
// applies the saved choice before first paint, so there is no flash.
const KEY = "ledger-theme";
type Theme = "light" | "dark";

function effective(): Theme {
  const set = document.documentElement.dataset.theme;
  if (set === "light" || set === "dark") return set;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(effective);

  // Follow the system while the reader has not chosen.
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => setTheme(effective());
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Private mode can refuse storage; the choice still holds for this visit.
    }
    setTheme(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme === "dark" ? "Switch to light paper" : "Switch to night ink"}
      title={theme === "dark" ? "Light paper" : "Night ink"}
      className="text-ink-secondary hover:text-ink border-rule rounded border px-2 py-1 text-xs"
    >
      {theme === "dark" ? "☀ Paper" : "☾ Ink"}
    </button>
  );
}
