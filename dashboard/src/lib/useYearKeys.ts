import { useEffect, useRef } from "react";

type Options = {
  /** Called with -1 / +1 (or -5 / +5 with Shift). */
  onStep: (delta: number) => void;
  /** Optional Spacebar handler for Play / Pause. */
  onTogglePlay?: () => void;
  enabled?: boolean;
};

/**
 * Keyboard year navigation: h / l and ← / → step one year (Shift steps five).
 * Ignores keystrokes inside form fields, sliders, or with modifier keys so
 * /sql and /born text inputs stay untouched.
 */
export function useYearKeys({ onStep, onTogglePlay, enabled = true }: Options) {
  const stepRef = useRef(onStep);
  const playRef = useRef(onTogglePlay);
  stepRef.current = onStep;
  playRef.current = onTogglePlay;

  useEffect(() => {
    if (!enabled) return;
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (
        target.closest("input, select, textarea, [contenteditable], [role=slider]") ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }

      if (event.key === "ArrowLeft" || event.key === "h" || event.key === "H") {
        event.preventDefault();
        stepRef.current(event.shiftKey ? -5 : -1);
      } else if (event.key === "ArrowRight" || event.key === "l" || event.key === "L") {
        event.preventDefault();
        stepRef.current(event.shiftKey ? 5 : 1);
      } else if (event.key === " " && playRef.current && !target.closest("button, a")) {
        event.preventDefault();
        playRef.current();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}
