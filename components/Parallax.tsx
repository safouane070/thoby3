"use client";

import { useRef, type ReactNode } from "react";
import { useScrollProgress } from "@/lib/use-scroll-progress";

// Van "bovenrand onderaan het scherm" tot "onderrand bovenaan het scherm": de hele doorloop.
const enter = (screen: number) => screen;
const leave = (_: number, height: number) => -height;

/**
 * Schuift de inhoud langzamer of sneller dan de pagina mee (decoratief, dus mag). `distance` in px over de hele doorloop.
 * Met `zoom` blijft de bovenrand staan en groeit de inhoud vanaf het midden van de doorloop (0.1 = 10%): in rust zie je alles,
 * en er valt nooit een gat.
 * Eén transform-string: draait op de compositor, ook terwijl de pagina nog laadt.
 */
export function Parallax({ children, distance = 80, scale = 1, zoom, className = "" }: { children: ReactNode; distance?: number; scale?: number; zoom?: number; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const transform = (p: number) => zoom ? `scale(${1 + zoom * Math.max(0, 2 * p - 1)})` : `translateY(${(p - 0.5) * distance}px) scale(${scale})`;
  useScrollProgress(box, enter, leave, (p) => { if (layer.current) layer.current.style.transform = transform(p); });
  return (
    <div ref={box} className={className}>
      {/* "Minder beweging" via CSS: in de render zou de server-HTML (met verschuiving) blijven staan. */}
      <div ref={layer} style={{ transform: transform(0), ...(zoom && { transformOrigin: "50% 0" }) }} className="relative h-full w-full will-change-transform motion-reduce:!transform-none">{children}</div>
    </div>
  );
}
