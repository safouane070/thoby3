"use client";

import { useEffect, useEffectEvent, type RefObject } from "react";

/** Plek van de bovenrand (px vanaf de bovenkant van het scherm) bij een schermhoogte en een elementhoogte. */
type Edge = (screen: number, height: number) => number;

/**
 * Roept `apply` aan met 0 tot 1: hoe ver het element is op weg van `from` naar `to`. Luistert alleen naar scrollen zolang
 * het element in beeld is, en krijgt de eerste maat van de IntersectionObserver: dat kost bij het laden geen extra layout.
 */
export function useScrollProgress(ref: RefObject<HTMLElement | null>, from: Edge, to: Edge, apply: (progress: number) => void, enabled = true) {
  const update = useEffectEvent((box: DOMRectReadOnly) => {
    const start = from(window.innerHeight, box.height), end = to(window.innerHeight, box.height);
    apply(Math.min(1, Math.max(0, (start - box.top) / (start - end))));
  });
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    let frame = 0;
    const onScroll = () => { frame ||= requestAnimationFrame(() => { frame = 0; update(el.getBoundingClientRect()); }); };
    const stop = () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); };
    const io = new IntersectionObserver((entries) => {
      const last = entries[entries.length - 1];
      update(last.boundingClientRect);
      stop();
      if (!last.isIntersecting) return;
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onScroll);
    });
    io.observe(el);
    return () => { io.disconnect(); stop(); cancelAnimationFrame(frame); };
  }, [ref, enabled]);
}
