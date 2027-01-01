"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { isCheckout, langOf, localPath, withoutLang } from "./paths";
import { LANG_KEY as KEY, isLang, translator, type Dict, type Lang } from "./translate";

/**
 * De taal van deze pagina. In de winkel zegt het adres het (/en/…). Afrekenen heeft één adres: daar komt de taal uit
 * ?lang= (terug van de bank), anders van de winkelpagina waar je vandaan komt, anders van je eerdere keuze.
 * Dezelfde volgorde staat in het script in app/layout.tsx.
 */
const read = (): Lang => {
  if (!isCheckout(location.pathname)) return langOf(location.pathname) ?? "nl";
  try {
    for (const v of [new URLSearchParams(location.search).get("lang"), sessionStorage.getItem(KEY), localStorage.getItem(KEY)]) if (isLang(v)) return v;
  } catch {}
  return "nl";
};
const never = () => () => {};
export function useLang(): Lang {
  const path = usePathname();
  const stored = useSyncExternalStore(never, read, () => "nl" as Lang);
  return isCheckout(path) ? stored : langOf(path) ?? "nl";
}

/** Gekozen in het taalmenu: onthouden en naar hetzelfde adres in die taal. */
export function setLang(lang: Lang) {
  try { localStorage.setItem(KEY, lang); sessionStorage.setItem(KEY, lang); } catch {}
  const { pathname, search, hash } = location;
  const q = new URLSearchParams(search);
  if (isCheckout(pathname)) { q.set("lang", lang); location.search = String(q); return; }
  location.assign(localPath(withoutLang(pathname), lang) + search + hash);
}

// Eén woordenlijst per taal, pas opgehaald als iemand die taal kiest: Nederlandse bezoekers laden niets extra's.
const load: Record<Exclude<Lang, "nl">, () => Promise<{ default: Dict }>> = {
  en: () => import("@/i18n/en.json"),
  de: () => import("@/i18n/de.json"),
  fr: () => import("@/i18n/fr.json"),
  it: () => import("@/i18n/it.json"),
  da: () => import("@/i18n/da.json"),
  es: () => import("@/i18n/es.json"),
  no: () => import("@/i18n/no.json"),
  ar: () => import("@/i18n/ar.json"),
};

// De vaste tekst staat al vertaald in de HTML; de woordenlijst is voor wat daarna verschijnt (winkelwagen, meldingen) en voor
// afrekenen. Haal hem op zodra dit bestand laadt, niet pas als React klaar is. Lukt dat niet, dan probeert applyLanguage het opnieuw en vangt die de fout af.
if (typeof window !== "undefined") {
  const saved = read();
  if (saved !== "nl") load[saved]().catch(() => {});
}

const ATTRS = ["aria-label", "alt", "placeholder", "title"];
// Wat we zelf schreven, met het Nederlands erachter. Schrijft React iets nieuws, dan is dát het nieuwe origineel.
const texts = new Map<Text, { nl: string; out: string }>();
const attrs = new Map<Element, Record<string, { nl: string; out: string }>>();

let active: Lang = "nl";

/** Houdt de pagina in deze taal. Van taal wisselen laadt een ander adres, dus terugzetten hoeft nooit. */
export async function applyLanguage(lang: Lang) {
  try {
    const dict = lang === "nl" ? undefined : (await load[lang]()).default;
    if (read() !== lang) return;
    if (dict && active !== lang) { active = lang; translatePage(translator(lang, dict)); }
    // Alleen schrijven als er iets verandert: een nieuw lang- of dir-attribuut laat de browser de hele pagina opnieuw stylen.
    const root = document.documentElement;
    const dir = lang === "ar" ? "rtl" : "ltr";
    if (root.lang !== lang) root.lang = lang;
    if (root.dir !== dir) root.dir = dir;
    delete document.documentElement.dataset.wait;
  } catch {
    // Woordenlijst niet te laden (geen verbinding): dan blijft staan wat er staat, maar wel zichtbaar.
    delete document.documentElement.dataset.wait;
  }
}

/** Vertaalt ter plekke en houdt nieuwe tekst bij. Wat al vertaald in de HTML stond, kent de woordenlijst niet en blijft dus staan. */
function translatePage(t: (text: string) => string) {
  // nodeValue aanpassen in plaats van de knoop vervangen: React houdt zijn verwijzing en kan de tekst blijven bijwerken.
  const write = (n: Text, out: string) => {
    const known = texts.get(n);
    const nl = known && known.out === n.data ? known.nl : n.data;
    if (out === nl && !known) return;
    texts.set(n, { nl, out });
    if (n.data !== out) n.data = out;
  };
  const source = (n: Text) => { const k = texts.get(n); return k && k.out === n.data ? k.nl : n.data; };

  const text = (n: Text) => {
    const parent = n.parentElement;
    if (!parent || parent.closest("script,style,[translate=no]")) return;
    // Koppen die per woord animeren: vertaal de hele regel en verdeel die opnieuw over de woordvakjes.
    const line = parent.closest("[data-line]");
    if (line) {
      const words = [...line.querySelectorAll<HTMLElement>("[data-word]")].map((el) => (el.firstChild ?? el.appendChild(document.createTextNode(""))) as Text);
      const to = t(line.getAttribute("data-line")!).split(" ");
      words.forEach((w, i) => write(w, i < words.length - 1 ? to[i] ?? "" : to.slice(i).join(" ")));
      return;
    }
    write(n, t(source(n)));
  };
  const attr = (el: Element, name: string) => {
    const now = el.getAttribute(name);
    if (!now || el.closest("[translate=no]")) return;
    const known = attrs.get(el)?.[name];
    const nl = known?.out === now ? known.nl : now;
    const out = t(nl);
    if (out === now) return;
    attrs.set(el, { ...attrs.get(el), [name]: { nl, out } });
    el.setAttribute(name, out);
  };
  const walk = (root: Node) => {
    if (root instanceof Text) return text(root);
    if (!(root instanceof Element)) return;
    for (const el of [root, ...root.querySelectorAll(ATTRS.map((a) => `[${a}]`).join())]) for (const a of ATTRS) attr(el, a);
    const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (it.nextNode()) text(it.currentNode as Text);
  };

  const observer = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === "attributes") attr(m.target as Element, m.attributeName!);
      else if (m.type === "characterData") text(m.target as Text);
      else m.addedNodes.forEach(walk);
    }
  });
  // Het hele document: zo gaan ook de paginatitel, lades en dialogen mee.
  observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  walk(document.documentElement);
}
