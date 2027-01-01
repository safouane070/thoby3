import type { CSSProperties } from "react";
import { ArrowUpRight } from "lucide-react";
import home from "@/content/home.json";
import { getProduct } from "@/lib/products";
import { average, type Review } from "@/lib/reviews";
import { Marquee } from "./Marquee";
import { Reveal, SplitTitle } from "./Reveal";

const summary = home.reviews;
const month = (d: string) => new Intl.DateTimeFormat("nl-NL", { month: "long", year: "numeric" }).format(new Date(d));

/** Vijf sterren in pure CSS (.stars in globals.css): 1 element per beoordeling in plaats van 25. */
export function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  // Gedeeltelijk gevuld: 4,6 toont 4,6 sterren, geen afgeronde 5 naast het cijfer. Tussen de sterren zit 2px.
  const full = Math.min(Math.max(rating, 0), 5);
  const filled = full * size + Math.floor(full) * 2;
  return <span className="stars" role="img" aria-label={`${rating} van de 5 sterren`} style={{ "--star": `${size}px`, "--filled": `${filled}px` } as CSSProperties} />;
}

/** De Trustpilot-score van de winkel op één regel, met link; niets zonder score in het CMS. */
export function TrustScore() {
  if (!summary.url) return null;
  return (
    <a href={summary.url} target="_blank" rel="noopener noreferrer" className="group inline-flex min-h-8 items-center gap-2 text-sm">
      <Stars rating={Number(summary.score.replace(",", "."))} size={14} />
      <span className="num font-semibold">{summary.score}</span>
      <span className="text-muted underline decoration-line-strong underline-offset-4 group-hover:decoration-ink">{summary.count} reviews op Trustpilot</span>
    </a>
  );
}

/**
 * Reviewblok; rendert niets zonder reviews (nooit lege of verzonnen social proof). Staat er een Trustpilot-score in het
 * CMS, dan tonen we die (met link) in plaats van een eigen gemiddelde: de selectie hier is niet het hele beeld.
 * De kaarten lopen als band voorbij en staan stil zodra je eroverheen gaat om te lezen.
 */
export function Reviews({ items, id = "reviews", className = "" }: { items: Review[]; id?: string; className?: string }) {
  if (!items.length) return null;
  // Te weinig kaarten voor een naadloze band op een breed scherm: dan herhalen we de reeks binnen één kopie.
  const row = items.length < 6 ? [...items, ...items] : items;
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={className}>
      <div className="mx-auto flex max-w-[1440px] flex-col items-start gap-6 px-5 md:flex-row md:items-end lg:px-10">
        <h2 id={`${id}-title`} className="display text-[clamp(2.25rem,4.4vw,3.75rem)] md:me-auto"><SplitTitle first={summary.title} second={summary.titleSecond} /></h2>
        <Reveal>
          {summary.url ? (
            <a href={summary.url} target="_blank" rel="noopener noreferrer" className="group flex items-end gap-4">
              <span className="display text-[3.25rem] !leading-[0.8]">{summary.score}</span>
              <span className="text-sm leading-snug">
                <Stars rating={Number(summary.score.replace(",", "."))} size={15} />
                <span className="mt-1 flex items-center gap-1 underline decoration-line-strong underline-offset-4 group-hover:decoration-ink">
                  {summary.count} reviews op Trustpilot <ArrowUpRight size={14} aria-hidden />
                </span>
              </span>
            </a>
          ) : (
            <p className="flex items-center gap-3 text-sm"><Stars rating={average(items)} size={16} /> {items.length} {items.length === 1 ? "review" : "reviews"}</p>
          )}
        </Reveal>
      </div>

      <Reveal delay={0.1} className="mt-10 lg:mt-14">
        <Marquee seconds={row.length * 9} touch="scroll" label="Klantreviews">
          <ul className="flex">
            {row.map((r, i) => {
              const p = r.product ? getProduct(r.product) : undefined;
              return (
                <li key={i} className="me-4 flex w-[20rem] shrink-0 flex-col rounded-2xl bg-studio p-6 sm:w-[24rem] sm:p-7">
                  <Stars rating={r.rating} size={13} />
                  <blockquote className="mb-6 mt-4 text-[1.0625rem] leading-relaxed">“{r.text}”</blockquote>
                  <p className="mt-auto flex items-center gap-3 text-sm">
                    <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-medium text-paper">{r.name.trim()[0]}</span>
                    <span>
                      <span className="font-semibold">{r.name}</span>
                      {r.place && <span className="text-muted">, {r.place}</span>}
                      {r.date && <span className="text-muted"> · {month(r.date)}</span>}
                      {(r.height || r.size) && <span className="num block text-xs text-muted">{[r.height && `${r.height} cm`, r.size && `maat ${r.size}`].filter(Boolean).join(" · ")}</span>}
                      {p && <span className="block text-xs text-muted">Kocht: {p.kind === "thobe" ? "Thobe " : ""}{p.name}</span>}
                    </span>
                  </p>
                </li>
              );
            })}
          </ul>
        </Marquee>
      </Reveal>
    </section>
  );
}
