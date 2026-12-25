"use client";

import { useEffect, useState } from "react";

/** Houdt een element nog `ms` in de pagina nadat het dichtgaat, zodat de CSS-uitanimatie kan spelen. */
export function useExit(open: boolean, ms: number) {
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);
  useEffect(() => {
    if (open || !shown) return;
    // Een timer in plaats van animationend: die vuurt niet in verborgen tabbladen.
    const t = setTimeout(() => setShown(false), ms);
    return () => clearTimeout(t);
  }, [open, shown, ms]);
  return open || shown;
}
