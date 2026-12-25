"use client";

import { useRef, type ReactNode } from "react";
import { useScrollProgress } from "@/lib/use-scroll-progress";

// Van "bovenrand onderaan het scherm" tot "onderrand bovenaan het scherm": de hele doorloop.
const enter = (screen: number) => screen;
const leave = (_: number, height: number) => -height;

/**
 * Schuift de inhoud langzamer of sneller dan de pagina mee (decoratief, dus mag). `distance` in px over de hele doorloop.
 * Eén transform-string: draait op de compositor, ook terwijl de pagina nog laadt.
 */
export function Parallax({ children, distance = 80, scale = 1, className = "" }: { children: ReactNode; distance?: number; scale?: number; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const transform = (p: number) => `translateY(${(p - 0.5) * distance}px) scale(${scale})`;
  useScrollProgress(box, enter, leave, (p) => { if (layer.current) layer.current.style.transform = transform(p); });
  return (
    <div ref={box} className={className}>
      {/* "Minder beweging" via CSS: in de render zou de server-HTML (met verschuiving) blijven staan. */}
      <div ref={layer} style={{ transform: transform(0) }} className="relative h-full w-full will-change-transform motion-reduce:!transform-none">{children}</div>
    </div>
  );
}
