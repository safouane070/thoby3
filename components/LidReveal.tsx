"use client";

import Image from "next/image";
import { useRef } from "react";
import { useAfterPaint } from "@/lib/after-paint";
import { useMediaQuery } from "@/lib/use-media-query";
import { useScrollProgress } from "@/lib/use-scroll-progress";
import { Emblem } from "./Brand";

// Begint als de bovenrand op 90% van het scherm staat, klaar als het midden op 40% staat.
const start = (screen: number) => screen * 0.9;
const done = (screen: number, height: number) => screen * 0.4 - height / 2;
/** Waarde tussen twee punten, met de uitersten vastgehouden. */
const between = (p: number, [p0, p1]: [number, number], [v0, v1]: [number, number]) => v0 + (v1 - v0) * Math.min(1, Math.max(0, (p - p0) / (p1 - p0)));

/**
 * De open doos onder het deksel. Bij het scrollen kantelt het deksel (zwart karton, goudfolie) omhoog weg.
 * Het deksel verschijnt pas na de eerste paint en nooit bij "minder beweging": zonder JS staat de foto er gewoon.
 */
export function LidReveal({ src, alt }: { src: string; alt: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const lid = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const reduce = useMediaQuery("(prefers-reduced-motion: reduce)");
  const show = useAfterPaint() && !reduce;
  useScrollProgress(ref, start, done, (p) => {
    if (!lid.current || !shade.current) return;
    const t = between(p, [0.15, 1], [0, 1]);
    // Eén transform-string (geen losse eigenschappen): die draait op de compositor en blijft vloeiend tijdens het laden.
    lid.current.style.transform = `translateY(${-118 * t}%) rotateX(${26 * t}deg)`;
    // Kantelend komt de onderrand naar je toe; in het laatste stuk vervaagt het deksel, zodat er nooit een zwarte rand blijft.
    lid.current.style.opacity = String(between(p, [0.85, 1], [1, 0]));
    shade.current.style.opacity = String(p < 0.8 ? between(p, [0.15, 0.8], [0.55, 0.15]) : between(p, [0.8, 1], [0.15, 0]));
  }, show);

  return (
    <div ref={ref} className="relative aspect-square w-full overflow-hidden [perspective:1400px]">
      <div className="absolute inset-0 overflow-hidden bg-[#e9eaea]">
        <Image src={src} alt={alt} fill sizes="(min-width:1024px) 50vw, 100vw" className="object-cover" />
        {/* Onzichtbaar tot de eerste meting: anders flitst het deksel dicht als je halverwege de pagina binnenkomt. */}
        {show && <div ref={shade} aria-hidden style={{ opacity: 0 }} className="absolute inset-0 bg-board" />}
      </div>
      {show && (
        <div ref={lid} aria-hidden style={{ opacity: 0, transformOrigin: "50% 0%" }}
          className="board absolute inset-0 flex items-center justify-center shadow-[0_24px_48px_-12px_rgba(0,0,0,0.6)] will-change-transform">
          <Emblem className="h-[30%] text-gold" />
        </div>
      )}
    </div>
  );
}
