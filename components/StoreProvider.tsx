"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { FITS, REWARD_FROM, GIFT_BOX_PRICE, SIZES, eur, getProduct, inStock, type Fit } from "@/lib/products";
import { MAX_QTY } from "@/lib/order";
import { track } from "@/lib/track";

export { MAX_QTY };
const STORAGE_KEY = "thoby3.store.v1";

// localStorage is door de gebruiker aan te passen: alleen bestaande, leverbare producten, maten en geldige aantallen komen terug.
const isLine = (v: unknown): v is Line => {
  const l = v as Line;
  const p = typeof l === "object" && l !== null ? getProduct(l.slug) : undefined;
  return !!p && !p.soldOut && typeof l.id === "string"
    && Number.isInteger(l.qty) && l.qty >= 1 && l.qty <= MAX_QTY
    && (l.size === undefined || SIZES.some((s) => s.label === l.size))
    && (l.fit === undefined || l.fit === "slim" || l.fit === "broad")
    && (!l.size || !l.fit || inStock(p, l.size, l.fit));
};

export type Line = { id: string; slug: string; size?: string; fit?: Fit; giftBox?: boolean; qty: number };
/** Jouw maat en pasvorm, één keer gekozen (balk, maatkaart, maathulp, productpagina) en daarna overal voorgeselecteerd. */
export type Pref = { size?: string; fit?: Fit };
const cleanPref = (v: unknown): Pref => {
  const p = (typeof v === "object" && v !== null ? v : {}) as Pref;
  return {
    ...(SIZES.some((s) => s.label === p.size) && { size: p.size }),
    ...((p.fit === "slim" || p.fit === "broad") && { fit: p.fit }),
  };
};
export type NewLine = Omit<Line, "id" | "qty">;

type Store = {
  lines: Line[];
  /** Pas true als de winkelwagen uit localStorage is ingelezen (daarvoor is hij altijd leeg). */
  ready: boolean;
  count: number;
  subtotal: number;
  /** Cadeau (Musk & Siwak) zodra er een thobe in de winkelwagen ligt. */
  giftUnlocked: boolean;
  /** Eén set Musk & Siwak per thobe, zoals de site belooft. */
  giftSets: number;
  /** Gratis verzending (EU) vanaf REWARD_FROM. */
  freeShipping: boolean;
  remainingForShipping: number;
  add: (l: NewLine) => void;
  setQty: (id: string, qty: number) => void;
  /** Na een geslaagde betaling. */
  clear: () => void;
  lineUnit: (l: Line) => number;
  drawerOpen: boolean;
  setDrawerOpen: (v: boolean) => void;
  wishlist: string[];
  toggleWish: (slug: string) => void;
  money: (amount: number) => string;
  pref: Pref;
  setPref: (p: Pref) => void;
  /** De regel die net is toegevoegd: de winkelwagen licht hem kort op, zodat je ziet wát er bij kwam. */
  lastAdded: string;
};

const Ctx = createContext<Store | null>(null);
export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [pref, setPrefState] = useState<Pref>({});
  const [lastAdded, setLastAdded] = useState("");
  const [announcement, setAnnouncement] = useState("");
  // State (geen ref): pas in de render ná het inlezen staat ready op true. Met een ref schreef het opslaan-effect bij een
  // dubbele mount (React Strict Mode) de lege beginstand weg vóór het inlezen, en was de winkelwagen na herladen leeg.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ lines, wishlist, pref })); } catch {}
  }, [lines, wishlist, pref, ready]);

  useEffect(() => {
    // Inlezen uit een extern systeem na hydration (SSR kent localStorage niet), en opnieuw zodra een ander tabblad iets
    // wijzigt of de browser deze pagina uit het geheugen terughaalt. Anders overschrijft een oud tabblad de winkelwagen.
    const load = () => {
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
        if (!saved) return;
        setLines(Array.isArray(saved.lines) ? saved.lines.filter(isLine) : []);
        setWishlist(Array.isArray(saved.wishlist) ? saved.wishlist.filter((s: unknown) => typeof s === "string" && getProduct(s)) : []);
        setPrefState(cleanPref(saved.pref));
      } catch {}
    };
    load();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReady(true);
    const onStorage = (e: StorageEvent) => { if (e.key === STORAGE_KEY) load(); };
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) load(); };
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", onShow);
    return () => { window.removeEventListener("storage", onStorage); window.removeEventListener("pageshow", onShow); };
  }, []);

  const lineUnit = useCallback((l: Line) => (getProduct(l.slug)?.price ?? 0) + (l.giftBox ? GIFT_BOX_PRICE : 0), []);

  const lastAdd = useRef({ id: "", at: 0 });
  const add = useCallback((n: NewLine) => {
    const id = [n.slug, n.size, n.fit, n.giftBox ? "box" : ""].join("|");
    // Dubbelklik (of een tik terwijl de lade nog laadt) telt niet als tweede stuk.
    const now = Date.now();
    if (lastAdd.current.id === id && now - lastAdd.current.at < 600) return;
    lastAdd.current = { id, at: now };
    setLines((ls) =>
      ls.some((l) => l.id === id) ? ls.map((l) => (l.id === id ? { ...l, qty: Math.min(MAX_QTY, l.qty + 1) } : l)) : [...ls, { ...n, id, qty: 1 }],
    );
    setLastAdded(id);
    // Wie vanaf de homepage bestelt, slaat de productpagina over: die stappen tellen dan hier mee.
    track("product");
    if (n.size) track("size");
    track("cart");
    if (n.size || n.fit) setPrefState((x) => ({ ...x, ...(n.size && { size: n.size }), ...(n.fit && { fit: n.fit }) }));
    const p = getProduct(n.slug);
    const detail = n.size ? `, maat ${n.size}, ${FITS.find((f) => f.id === n.fit)?.label}` : "";
    const msg = `${p?.kind === "thobe" ? "Thobe " : ""}${p?.name}${detail} toegevoegd aan je winkelwagen.`;
    // Een no-break space laat screenreaders een identiek bericht opnieuw voorlezen.
    setAnnouncement((prev) => (prev === msg ? `${msg} ` : msg));
    setDrawerOpen(true);
  }, []);

  const setQty = useCallback(
    (id: string, qty: number) => setLines((ls) => (qty <= 0 ? ls.filter((l) => l.id !== id) : ls.map((l) => (l.id === id ? { ...l, qty: Math.min(MAX_QTY, qty) } : l)))),
    [],
  );

  const clear = useCallback(() => setLines([]), []);
  const setPref = useCallback((p: Pref) => setPrefState((x) => ({ ...x, ...cleanPref(p) })), []);
  const toggleWish = useCallback((slug: string) => setWishlist((w) => (w.includes(slug) ? w.filter((s) => s !== slug) : [...w, slug])), []);

  const value = useMemo<Store>(() => {
    const subtotal = lines.reduce((sum, l) => sum + lineUnit(l) * l.qty, 0);
    const giftSets = lines.reduce((n, l) => n + (getProduct(l.slug)?.kind === "thobe" ? l.qty : 0), 0);
    return {
      lines,
      ready,
      count: lines.reduce((n, l) => n + l.qty, 0),
      subtotal,
      giftUnlocked: giftSets > 0,
      giftSets,
      freeShipping: subtotal >= REWARD_FROM,
      remainingForShipping: Math.max(0, REWARD_FROM - subtotal),
      add, setQty, clear, lineUnit, drawerOpen, setDrawerOpen, wishlist, toggleWish,
      money: eur,
      pref, setPref, lastAdded,
    };
  }, [lines, ready, drawerOpen, wishlist, add, setQty, clear, lineUnit, toggleWish, pref, setPref, lastAdded]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">{announcement}</p>
    </Ctx.Provider>
  );
}
