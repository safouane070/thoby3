import type { Step } from "./steps";

// In het geheugen, niet in een cookie of localStorage: elke stap telt één keer zolang de pagina open is.
const sent = new Set<Step>();

/** Telt anoniem dat iemand deze stap bereikt (functions/api/event.ts). */
export function track(step: Step) {
  // In next dev draaien de Cloudflare-functies niet.
  if (sent.has(step) || navigator.webdriver || process.env.NODE_ENV !== "production") return;
  sent.add(step);
  navigator.sendBeacon?.("/api/event", step);
}
