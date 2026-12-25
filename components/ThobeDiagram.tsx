"use client";

import { useEffect, useRef, useState } from "react";
import type { Fit, ThobeSize } from "@/lib/products";

// Platte tekening van de thobe op schaal: 1 eenheid = 1 cm, op één vast raster, zodat XL echt groter is dan S
// en breed echt breder dan slank. Maten uit de maattabel (plat gemeten). Kraag, mouwhoek en manchet zijn vaste
// aannames voor de vorm, niet gemeten.
const COLLAR = 8; // halve kraagbreedte
const DROP = 4; // schouderval
const ANGLE = (25 * Math.PI) / 180; // mouw hangt 25° van het lichaam af
const CUFF = 13;
const FLARE = 4; // zoom iets wijder dan de borst
const GAP = 58; // afstand van het midden tot het hart van elke thobe: ruimte voor de verste mouw (XL-2: 53 cm)
// Papier als vulling: een lijntekening zoals een technische modetekening, alleen omtrek en stiksels.
const FILL = "var(--paper)";

export type Shape = { chest: number; shoulders: number; sleeve: number; length: number };
const num = (v: string) => Number(v) || 0;
export const shapeOf = (s: ThobeSize, fit: Fit): Shape => ({ chest: num(s.chest[fit]), shoulders: num(s.shoulders[fit]), sleeve: num(s.sleeve[fit]), length: num(s.length) });

function geometry({ chest, shoulders, sleeve, length }: Shape) {
  const ch = chest / 2, sh = shoulders / 2;
  const arm = DROP + 18 + chest / 6; // okselhoogte groeit mee met de borst
  const sin = Math.sin(ANGLE), cos = Math.cos(ANGLE);
  const outer = [sh + sleeve * sin, DROP + sleeve * cos];
  const inner = [outer[0] - CUFF * cos, outer[1] + CUFF * sin];
  const hem = ch + FLARE;
  // Manchetstiksel: de manchetrand 5 cm terug langs de mouw.
  const back = (p: number[]) => [p[0] - 5 * sin, p[1] - 5 * cos];
  const cuff = [back(outer), back(inner)];
  const f = (n: number) => n.toFixed(2);
  // Rechterhelft met de klok mee, dan gespiegeld terug: elke maat heeft dezelfde puntenreeks, dus de vorm loopt vloeiend over.
  const right = [[COLLAR, 0], [sh, DROP], outer, inner, [ch, arm], [hem, length]];
  const left = right.toReversed().map(([x, y]) => [-x, y]);
  const d = `M${right.map(([x, y]) => `${f(x)} ${f(y)}`).join(" L")} L${left.map(([x, y]) => `${f(x)} ${f(y)}`).join(" L")} Z`;
  return { d, ch, arm, hem, cuff };
}

/**
 * Loopt bij een andere maat vloeiend naar de nieuwe vorm (kritisch gedempte veer, ongeveer een halve seconde). Alle punten
 * van de tekening zijn lineair in deze vier maten, dus die laten bewegen is genoeg. Bij "minder beweging" meteen goed.
 */
function useSpring({ chest, shoulders, sleeve, length }: Shape): Shape {
  const [shown, setShown] = useState<Shape>({ chest, shoulders, sleeve, length });
  const now = useRef(shown);
  useEffect(() => {
    const from = now.current, to = { chest, shoulders, sleeve, length };
    if (from.chest === chest && from.shoulders === shoulders && from.sleeve === sleeve && from.length === length) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let start = 0;
    let frame = requestAnimationFrame(function step(time) {
      start ||= time;
      const t = ((time - start) / 1000) * 16;
      const p = still || t > 9 ? 1 : 1 - (1 + t) * Math.exp(-t);
      const mix = (k: keyof Shape) => (p === 1 ? to[k] : from[k] + (to[k] - from[k]) * p);
      now.current = { chest: mix("chest"), shoulders: mix("shoulders"), sleeve: mix("sleeve"), length: mix("length") };
      setShown(now.current);
      if (p < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [chest, shoulders, sleeve, length]);
  return shown;
}

// Raster van 10 cm: per rij een lijn met alleen ronde stippen (streepje 0, ruimte 10). Eén element in plaats van 408 cirkels.
const DOTS = Array.from({ length: 17 }, (_, j) => `M-115 ${j * 10}H115`).join("");
const STITCH = { strokeWidth: 0.18, strokeDasharray: "0.6 0.6" } as const;

/** Eén thobe rond x = 0: omtrek plus kraag, knoopsluiting, borstzak, manchetten en zoom als stiksels, zoals op een patroon. */
function Figure({ shape, chest }: { shape: Shape; chest: number }) {
  const g = geometry(shape);
  return (
    <g>
      <path d={g.d} fill={FILL} stroke="var(--ink)" strokeWidth="0.32" strokeLinejoin="miter" />
      <g stroke="var(--ink)" strokeWidth="0.24" fill="none">
        <path d={`M${-COLLAR} 0 V-3.6 Q0 -4.8 ${COLLAR} -3.6 V0`} fill={FILL} />
        <path d={`M${-COLLAR + 0.9} -0.9 Q0 -1.9 ${COLLAR - 0.9} -0.9`} {...STITCH} />
        <line x1="0" y1="-1" x2="0" y2="34" />
        <line x1="2.6" y1="0" x2="2.6" y2="34" {...STITCH} />
        {[4, 11, 18, 25, 32].map((y) => <circle key={y} cx="1.3" cy={y} r="0.75" fill="var(--paper)" />)}
        <g transform={`translate(${g.ch * 0.42} 0)`}>
          <path d="M0 14 H8.5 V22.6 Q8.5 23.8 7.3 23.8 H1.2 Q0 23.8 0 22.6 Z" fill={FILL} />
          <line x1="0" y1="15.4" x2="8.5" y2="15.4" {...STITCH} />
        </g>
        {[1, -1].map((side) => (
          <line key={side} {...STITCH}
            x1={side * g.cuff[0][0]} y1={g.cuff[0][1]} x2={side * g.cuff[1][0]} y2={g.cuff[1][1]} />
        ))}
        <line {...STITCH} x1={-g.hem + 0.6} y1={shape.length - 3} x2={g.hem - 0.6} y2={shape.length - 3} />
      </g>
      {/* Borstbreedte, het enige dat tussen slank en breed verschilt: getekend als maatlijn van oksel tot oksel. */}
      <g stroke="var(--ink)" strokeWidth="0.28">
        <line x1={-g.ch} x2={g.ch} y1={g.arm + 4} y2={g.arm + 4} />
        {[-1, 1].map((side) => (
          <line key={side} x1={side * g.ch} x2={side * g.ch} y1={g.arm + 2.6} y2={g.arm + 5.4} />
        ))}
      </g>
      <text x="0" y={g.arm + 9.2} textAnchor="middle" fontSize="3" fill="var(--ink)" className="num">
        {chest} cm
      </text>
    </g>
  );
}

/**
 * Slank (-1) en breed (-2) van één maat naast elkaar op hetzelfde raster. Tussen de twee loopt één lengtelijn
 * met stippellijnen naar kraag en zoom: dat ze even lang zijn, zie je in plaats van dat je het leest.
 */
export function ThobePair({ slim, broad, className = "" }: { slim: Shape; broad: Shape; className?: string }) {
  // Bewegende vormen voor de tekening; de tekst en het label hieronder noemen meteen de nieuwe maat.
  const s = useSpring(slim), b = useSpring(broad);
  const len = s.length;
  const sHem = geometry(s).hem, bHem = geometry(b).hem;
  return (
    <svg viewBox="-118 -12 236 172" className={className} role="img"
      aria-label={`Twee thobes op schaal, allebei ${slim.length} cm lang. Slank: borst ${slim.chest} cm, schouders ${slim.shoulders} cm. Breed: borst ${broad.chest} cm, schouders ${broad.shoulders} cm.`}>
      {/* Raster van 10 cm als stippen op de kruispunten, zoals op architectenpapier: schaal zonder ruis. */}
      <path d={DOTS} fill="none" stroke="var(--line-strong)" strokeWidth="0.56" strokeLinecap="round" strokeDasharray="0 10" />

      <g transform={`translate(${-GAP} 0)`}><Figure shape={s} chest={slim.chest} /></g>
      <g transform={`translate(${GAP} 0)`}><Figure shape={b} chest={broad.chest} /></g>

      {/* Zelfde lengte: verticale maatlijn in het midden, stippellijnen naar de kraag- en de zoomhoogte van allebei. */}
      <g stroke="var(--muted)" fill="none">
        <line x1={-GAP + COLLAR + 1} y1="-6" x2={GAP - COLLAR - 1} y2="-6" strokeWidth="0.2" strokeDasharray="0.8 0.8" />
        <line strokeWidth="0.2" strokeDasharray="0.8 0.8"
          x1={-GAP + sHem + 1} y1={len} x2={GAP - bHem - 1} y2={len} />
        <line x1="0" x2="0" y1="-6" y2={len} strokeWidth="0.28" />
        <line x1="-1.6" y1="-6" x2="1.6" y2="-6" strokeWidth="0.28" />
        <line x1="-1.6" x2="1.6" y1={len} y2={len} strokeWidth="0.28" />
      </g>
    </svg>
  );
}
