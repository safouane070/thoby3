"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useMediaQuery } from "@/lib/use-media-query";
import { EmblemCutout } from "./Brand";

// De doos in de foto opgemeten, in procenten van de foto. Alles rekent in procenten en cqw, dus het deksel past op elk
// scherm precies. Een andere foto in het CMS heeft andere maten: dan staat de foto er gewoon, zonder deksel dat beweegt.
const PHOTO = "/img/box-open-full.jpg";
const PLATE = "/img/box-open-plate.jpg"; // dezelfde foto zonder deksel
const HINGE = 48.31;
const OUTSIDE = { height: 41.5, clip: "polygon(17.38% 0, 82.4% 0, 85.5% 100%, 15.95% 100%)" };
const INSIDE = { height: 44.85, clip: "polygon(9.53% 0, 91.79% 0, 82.35% 100%, 17.47% 100%)" };
const SIZES = "(min-width:768px) 50vw, 100vw";
/** Hoogte van een dekselzijde binnen .lid, dat zelf van het scharnier tot de onderrand loopt. */
const ofLid = (height: number) => `${(height / (100 - HINGE)) * 100}%`;

/**
 * De geschenkdoos gaat open zodra hij goed in beeld komt: er glijdt licht over de goudfolie, de dichte doos schuift vanuit het
 * midden naar zijn plek en het deksel draait om het scharnier open, tot het precies op het deksel in de foto ligt. Op tijd en
 * niet op de scrollstand, dus altijd vloeiend (app/globals.css, .lid-box). Uit beeld sluit hij weer. Zonder JavaScript of met
 * "minder beweging" staat de open doos er meteen.
 */
export function LidReveal({ src, alt }: { src: string; alt: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(true);
  const reduce = useMediaQuery("(prefers-reduced-motion: reduce)");
  const moves = src === PHOTO && !reduce;

  useEffect(() => {
    const el = box.current;
    if (!el || !moves) return;
    // Dicht zolang hij buiten beeld is; open zodra de bovenrand in het bovenste 38% staat. De dichte doos is dan helemaal te zien.
    const away = new IntersectionObserver(([e]) => { if (!e.isIntersecting) setOpen(false); });
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) setOpen(true); }, { rootMargin: "0px 0px -62% 0px" });
    away.observe(el);
    near.observe(el);
    return () => { away.disconnect(); near.disconnect(); };
  }, [moves]);

  return (
    <div ref={box} data-open={open} className="lid-box relative aspect-[2317/2600] w-full overflow-hidden bg-[#dadcdb] [container-type:inline-size]">
      {moves ? (
        // Oogpunt op de hoogte van het scharnier: halverwege is het deksel precies een streep en wisselt buiten- voor binnenkant.
        <div className="lid-stage absolute inset-0" style={{ perspective: "520cqw", perspectiveOrigin: `50% ${HINGE}%` }}>
          <Image src={PLATE} alt={alt} fill sizes={SIZES} className="object-cover" />
          {/* De onderrand van de foto loopt over in het vlak: dat zie je als de dichte doos hoger ligt. */}
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-[8%] bg-linear-to-t from-[#dadcdb] to-[#dadcdb]/0" />
          <div aria-hidden className="lid-shadow absolute inset-x-0" style={{ top: `${HINGE}%`, height: `${OUTSIDE.height}%`, clipPath: OUTSIDE.clip }} />
          <div aria-hidden className="lid absolute inset-x-0 bottom-0" style={{ top: `${HINGE}%` }}>
            <div className="lid-outside absolute inset-x-0 top-0 flex items-center justify-center" style={{ height: ofLid(OUTSIDE.height), clipPath: OUTSIDE.clip }}>
              {/* Goud met een lichtstreep erover, gezien door het uitgesneden logo: alleen de streep beweegt, met transform. */}
              <div className="relative aspect-[2009/1150] h-[42%]">
                <div className="absolute inset-px overflow-hidden bg-gold"><div className="lid-light absolute -inset-y-1/4 w-1/2" /></div>
                <EmblemCutout className="absolute inset-0 h-full w-full text-[#18181a]" />
              </div>
              <div className="lid-gloss absolute inset-0" />
            </div>
            <div className="lid-inside absolute inset-x-0 top-0" style={{ height: ofLid(INSIDE.height), clipPath: INSIDE.clip }}>
              <div className="absolute inset-x-0" style={{ top: `${(-(HINGE - INSIDE.height) / INSIDE.height) * 100}%`, height: `${10000 / INSIDE.height}%` }}>
                <Image src={src} alt="" fill sizes={SIZES} className="object-cover" />
              </div>
              <div className="lid-shade absolute inset-0" />
            </div>
          </div>
        </div>
      ) : <Image src={src} alt={alt} fill sizes={SIZES} className="object-cover" />}
    </div>
  );
}
