"use client";

import { useSyncExternalStore } from "react";
import { LANG_KEY as KEY, isLang, translator, type Dict, type Lang } from "./translate";

const EVENT = "thoby:language";
let current: Lang | undefined;

const read = (): Lang => {
  if (current) return current;
  try { const v = localStorage.getItem(KEY); if (isLang(v)) return (current = v); } catch {}
  return (current = "nl");
};
const subscribe = (cb: () => void) => { window.addEventListener(EVENT, cb); return () => window.removeEventListener(EVENT, cb); };
export const useLang = () => useSyncExternalStore(subscribe, read, () => "nl" as Lang);

export function setLang(lang: Lang) {
  current = lang;
  try { localStorage.setItem(KEY, lang); } catch {}
  window.dispatchEvent(new Event(EVENT));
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

// Koos iemand eerder een andere taal, dan wacht de pagina op die woordenlijst: haal hem op zodra dit bestand laadt, niet pas
// als React klaar is. Lukt dat niet, dan probeert applyLanguage het opnieuw en vangt die de fout af.
if (typeof window !== "undefined") {
  const saved = read();
  if (saved !== "nl") load[saved]().catch(() => {});
}

const ATTRS = ["aria-label", "alt", "placeholder", "title"];
// Wat we zelf schreven, met het Nederlands erachter. Schrijft React iets nieuws, dan is dát het nieuwe origineel.
const texts = new Map<Text, { nl: string; out: string }>();
const attrs = new Map<Element, Record<string, { nl: string; out: string }>>();

let undo = () => {};

/** Zet de pagina om naar deze taal. Eerst laden, dan pas omzetten: geen flits Nederlands tussen twee talen. */
export async function applyLanguage(lang: Lang) {
  try {
    const dict = lang === "nl" ? undefined : (await load[lang]()).default;
    if (read() !== lang) return;
    undo();
    undo = dict ? translatePage(translator(lang, dict)) : () => {};
    // Alleen schrijven als er iets verandert: een nieuw lang- of dir-attribuut laat de browser de hele pagina opnieuw stylen.
    const root = document.documentElement;
    const dir = lang === "ar" ? "rtl" : "ltr";
    if (root.lang !== lang) root.lang = lang;
    if (root.dir !== dir) root.dir = dir;
    delete document.documentElement.dataset.wait;
  } catch {
    // Woordenlijst niet te laden (geen verbinding): dan blijft alles gewoon Nederlands, ook de vlag.
    if (read() === lang) setLang("nl");
  }
}

/** Vertaalt ter plekke en houdt nieuwe tekst bij. Geeft een functie terug die het Nederlands terugzet. */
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
      const words = [...line.querySelectorAll<HTMLElement>("[data-word]")].map((el) => el.firstChild as Text);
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

  return () => {
    observer.disconnect();
    for (const [n, { nl, out }] of texts) if (n.data === out) n.data = nl;
    for (const [el, set] of attrs) for (const [a, { nl, out }] of Object.entries(set)) if (el.getAttribute(a) === out) el.setAttribute(a, nl);
    texts.clear();
    attrs.clear();
  };
}
