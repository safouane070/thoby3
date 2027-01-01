"use client";

import Image from "next/image";
import Link from "./Link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ArrowLeft, Check, ChevronDown, Heart, Lock, Menu, ShoppingBag, X } from "lucide-react";
import { AnnouncementBar } from "./AnnouncementBar";
import { Logo } from "./Brand";
import { useStore } from "./StoreProvider";
import { FLAGS } from "@/lib/flags";
import { applyLanguage, setLang, useLang } from "@/lib/language";
import { getProduct } from "@/lib/products";
import { withoutLang } from "@/lib/paths";
import { track } from "@/lib/track";
import { LANGS, type Lang } from "@/lib/translate";
import { useExit } from "@/lib/use-exit";
import { useMediaQuery } from "@/lib/use-media-query";

const nav = [
  { id: "collectie", href: "/#collectie", label: "Collectie" },
  { id: "doos", href: "/#doos", label: "De doos" },
  { id: "pasvorm", href: "/#pasvorm", label: "Maatkaart" },
  { id: "faq", href: "/#faq", label: "Vragen" },
  { id: "contact", href: "/#contact", label: "Contact" },
];

// Bovenaan: alles zichtbaar. Omlaag scrollen: de hele balk schuift weg. Omhoog: de balk komt terug, zonder aankondiging.
// Externe bron (scrollpositie) zonder effect of extra render bij laden; 6px drempel tegen trillen.
let lastY = 0;
let scrollState: "top" | "up" | "down" = "top";
const updateScroll = () => {
  const y = window.scrollY;
  if (y <= 8) scrollState = "top";
  else if (Math.abs(y - lastY) > 6) scrollState = y > lastY && y > 400 ? "down" : "up";
  else return;
  lastY = y;
};
// Alleen meten bij het scrollen zelf (en één keer in het eerste frame, voor een herlaad halverwege de pagina). React vraagt
// de stand bij elke render op; las die dan scrollY, dan moest de browser midden in het laden de hele pagina doorrekenen.
const subscribeScroll = (cb: () => void) => {
  const onScroll = () => { updateScroll(); cb(); };
  const first = requestAnimationFrame(onScroll);
  window.addEventListener("scroll", onScroll, { passive: true });
  return () => { cancelAnimationFrame(first); window.removeEventListener("scroll", onScroll); };
};
const readScroll = () => scrollState;

const artikelen = (n: number) => `${n} ${n === 1 ? "artikel" : "artikelen"}`;
// Laatst bekeken winkelpagina (met maatkeuze in de query), voor "Verder winkelen" bij het afrekenen. In geheugen:
// na een volledige herlaad (bijv. terug van Mollie) is dat de homepage.
let shopPath = "/";
// 48px tapdoel op touch, 40px vanaf desktop.
const ICON_BTN = "press relative flex h-12 w-12 items-center justify-center lg:h-10 lg:w-10";
// Breedte nooit groter dan het scherm min de header-inspringing, zodat het paneel op 320px niet buiten beeld valt.
// Als style: een samengestelde Tailwind-klasse komt niet in de CSS terecht.
const fit = (rem: number) => `min(${rem}rem, calc(100vw - 1.5rem))`;

// Lichte disclosure i.p.v. Radix Popover (scheelt floating-ui in de eerste bundel).
// Esc sluit en zet focus terug op de knop, klik buiten sluit; open/dicht met dezelfde pop-animatie.
// Positie: rechts onder de dichtstbijzijnde relative ouder (de header-rij), dus altijd uitgelijnd met de balk.
function HeaderPanel({ label, triggerClass, trigger, width, onOpen, children }: {
  label: string; triggerClass: string; trigger: ReactNode; width: string; onOpen?: () => void; children: (close: () => void) => ReactNode;
}) {
  const id = useId();
  const [state, setState] = useState<"closed" | "open" | "closing">("closed");
  const btn = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setState((st) => (st === "open" ? "closing" : st)), []);

  useEffect(() => {
    if (state !== "open") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      btn.current?.focus();
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!box.current?.contains(t) && !btn.current?.contains(t)) close();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [state, close]);

  // Unmount na de sluitanimatie (100ms). Een timer i.p.v. animationend: die vuurt niet in verborgen tabbladen.
  useEffect(() => {
    if (state !== "closing") return;
    const t = setTimeout(() => setState("closed"), 120);
    return () => clearTimeout(t);
  }, [state]);

  return (
    <>
      <button ref={btn} type="button" aria-label={label} aria-expanded={state === "open"} aria-controls={id}
        onClick={() => { if (state === "open") close(); else { onOpen?.(); setState("open"); } }} className={triggerClass}>
        {trigger}
      </button>
      {state !== "closed" && (
        <div ref={box} id={id} role="region" aria-label={label} style={{ width }}
          className={`absolute end-0 top-full z-[60] mt-1 origin-top-right rtl:origin-top-left rounded-2xl border border-line bg-paper p-4 text-ink shadow-[0_16px_40px_-16px_rgba(11,11,11,0.25)] ${state === "open" ? "animate-[pop_160ms_var(--ease-out)]" : "animate-[pop_120ms_cubic-bezier(0.23,1,0.32,1)_reverse]"}`}>
          {children(close)}
        </div>
      )}
    </>
  );
}

function Wishlist({ onOpen }: { onOpen: () => void }) {
  const { wishlist, toggleWish, money } = useStore();
  return (
    <HeaderPanel label={`Verlanglijst, ${artikelen(wishlist.length)}`} width={fit(20)} triggerClass={ICON_BTN} onOpen={onOpen}
      trigger={<Heart size={18} className={wishlist.length ? "fill-ink" : ""} />}>
      {(close) => (
        <>
          <p className="display mb-3 text-lg">Verlanglijst</p>
          {wishlist.length === 0 ? (
            <p className="text-sm text-taupe">Tik op het hartje bij een product om het hier te bewaren.</p>
          ) : (
            <ul className="divide-y divide-line">
              {wishlist.map((slug) => {
                const p = getProduct(slug)!;
                return (
                  <li key={slug} className="flex items-center gap-3 py-3">
                    <Link href={`/product/${slug}`} onClick={close} className="flex flex-1 items-center gap-3">
                        <span className="relative h-14 w-11 shrink-0 overflow-hidden rounded-lg bg-studio"><Image src={p.images.primary} alt="" fill sizes="44px" className="object-cover mix-blend-multiply" /></span>
                        <span><span className="block text-sm font-medium">{p.name}</span><span className="text-xs text-taupe">{money(p.price)}</span></span>
                    </Link>
                    <button onClick={() => toggleWish(slug)} aria-label={`Verwijder ${p.name}`} className="press p-2"><X size={14} /></button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </HeaderPanel>
  );
}

// eslint-disable-next-line @next/next/no-img-element
const Flag = ({ lang }: { lang: Lang }) => <img src={FLAGS[lang]} alt="" width={22} height={16} className="h-4 w-[1.375rem] rounded-[3px] object-cover ring-1 ring-line" />;

function LanguageMenu({ onOpen }: { onOpen: () => void }) {
  const lang = useLang();
  const name = LANGS.find(([code]) => code === lang)![1];
  return (
    // Vlag, taal en pijltje: een losse vlag leest als plaatje, niet als menu. Onder 360px blijft alleen de code weg.
    <HeaderPanel label={`Taal kiezen, ${lang.toUpperCase()} ${name}`} width={fit(13)} onOpen={onOpen}
      triggerClass="press group flex h-12 items-center lg:h-10"
      trigger={
        <span translate="no" className="flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-2.5 text-[0.8125rem] font-medium group-hover:border-ink group-aria-expanded:border-ink">
          <Flag lang={lang} />
          <span className="uppercase max-[359px]:hidden xl:hidden">{lang}</span><span className="hidden xl:inline">{name}</span>
          <ChevronDown size={14} aria-hidden className="transition-transform duration-200 group-aria-expanded:rotate-180" />
        </span>
      }>
      {(close) => (
        <ul translate="no" className="-m-2 max-h-[calc(100dvh-8rem)] overflow-y-auto overscroll-contain">
          {LANGS.map(([code, own]) => (
            <li key={code}>
              <button type="button" lang={code} aria-current={lang === code || undefined} onClick={() => { setLang(code); close(); }}
                className="press flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm hover:bg-studio aria-[current]:font-semibold">
                <Flag lang={code} /> {own} {lang === code && <Check size={15} aria-hidden className="ms-auto" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </HeaderPanel>
  );
}

export function Header() {
  // Hier en niet in het menu: de header staat op elke pagina, ook bij het afrekenen (zonder taalknop).
  const lang = useLang();
  useEffect(() => { void applyLanguage(lang); }, [lang]);
  // De bedankpagina is het einde van een bezoek, geen nieuw bezoek.
  useEffect(() => { if (!location.pathname.startsWith("/afrekenen/")) track("visit"); }, []);
  const pathname = withoutLang(usePathname());
  const { count, setDrawerOpen, ready } = useStore();
  const scroll = useSyncExternalStore(subscribeScroll, readScroll, () => "top" as const);
  const [spy, setSpy] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const menuShown = useExit(menu, 100);
  const menuFade = "opacity-0 transition-opacity duration-100";
  const menuBtn = useRef<HTMLButtonElement>(null);
  const prev = useRef(count);
  const wasReady = useRef(ready);

  // Open menu: Esc sluit (focus terug op de knop) en de pagina eronder scrolt niet mee.
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenu(false);
      menuBtn.current?.focus();
    };
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      root.style.overflow = before;
      document.removeEventListener("keydown", onKey);
    };
  }, [menu]);
  const [bumped, setBumped] = useState(0);

  useEffect(() => {
    // Het inlezen uit de opslag bij het laden is geen toevoeging: alleen bumpen als de wagen al ingelezen was.
    if (wasReady.current && count > prev.current) setBumped((n) => n + 1);
    prev.current = count;
    wasReady.current = ready;
  }, [count, ready]);

  useEffect(() => {
    if (pathname !== "/") return;
    const seen = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) seen.add(e.target.id);
          else seen.delete(e.target.id);
        }
        setSpy(nav.find((n) => seen.has(n.id))?.id ?? null);
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    nav.forEach((n) => { const el = document.getElementById(n.id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, [pathname]);

  useEffect(() => {
    // Alleen een eigen pad: "//andere-site.nl" (bijv. via de 404-pagina) zou als protocol-relatieve link naar buiten gaan.
    const here = window.location.pathname + window.location.search;
    if (!pathname.startsWith("/afrekenen")) shopPath = /^\/(?![/\\])/.test(here) ? here : "/";
  }, [pathname]);

  // Menu sluit bij elke routewissel (ook via logo of winkelwagen): state bijstellen tijdens render, zonder effect.
  const [menuPath, setMenuPath] = useState(pathname);
  // Vanaf desktop bestaat het mobiele menu niet; anders bleef de scroll-lock hangen na het draaien of vergroten van het scherm.
  const desktop = useMediaQuery("(min-width: 1024px)");
  if (desktop && menu) setMenu(false);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setMenu(false);
  }

  // Alleen bij een bestaand product: de 404-pagina (ook op /product/onbekend) is zonder markering gebouwd, anders hydration-mismatch.
  const onProduct = pathname.startsWith("/product/") && !!getProduct(pathname.split("/")[2] ?? "");
  const active = hover ?? (onProduct ? "collectie" : pathname === "/" ? spy : null);

  // Eén pil die meeschuift naar het actieve item, in CSS (transform en breedte), zonder animatiebibliotheek.
  // Verschijnt op zijn plek en schuift alleen tussen items.
  const pill = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = pill.current;
    if (!el) return;
    const target = active ? el.parentElement?.querySelector<HTMLElement>(`[data-nav="${active}"]`) : null;
    if (!target) { el.style.opacity = "0"; return; }
    const appearing = el.style.opacity !== "1";
    if (appearing) el.style.transitionProperty = "opacity";
    el.style.transform = `translateX(${target.offsetLeft}px)`;
    el.style.width = `${target.offsetWidth}px`;
    el.style.opacity = "1";
    if (appearing) requestAnimationFrame(() => { el.style.transitionProperty = ""; });
    // Andere taal, andere woordbreedte: de pil meet opnieuw.
    const ro = new ResizeObserver(() => { el.style.transform = `translateX(${target.offsetLeft}px)`; el.style.width = `${target.offsetWidth}px`; });
    ro.observe(target.closest("ul")!);
    return () => ro.disconnect();
  }, [active]);

  // Afrekenen zonder afleiding: geen aankondiging of menu. Links een echte terugknop (een pijl lees je als "terug"),
  // rechts de winkelwagen om maat of aantal te wijzigen.
  if (pathname.replace(/\/$/, "") === "/afrekenen") return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-line bg-paper">
      {/* Drie kolommen (1fr auto 1fr): het logo staat in het midden en kan nooit over de knoppen schuiven. */}
      <div className="mx-auto grid h-14 max-w-[1440px] grid-cols-[1fr_auto_1fr] items-center px-2 lg:px-7">
        <Link href={shopPath} className="press tag flex min-h-12 items-center gap-1.5 justify-self-start rounded-full px-3 hover:bg-studio">
          <ArrowLeft size={16} aria-hidden /><span className="max-[400px]:sr-only">Verder winkelen</span>
        </Link>
        <Link href="/" aria-label="THOBY3, naar de homepage" className="inline-flex h-12 items-center"><Logo className="h-[clamp(1rem,5vw,1.125rem)] text-ink" /></Link>
        <div className="flex items-center justify-self-end">
          <p className="flex items-center gap-1.5 px-2 text-[0.8125rem] text-muted"><Lock size={14} aria-hidden /><span className="max-sm:sr-only">Veilig afrekenen</span></p>
          <button type="button" className={`${ICON_BTN} rounded-full hover:bg-studio`} onClick={() => setDrawerOpen(true)} aria-label={`Winkelwagen aanpassen, ${artikelen(count)}`}>
            <ShoppingBag size={18} />
            {count > 0 && <span className="num absolute end-1.5 top-2 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-ink px-1 text-[0.6875rem] font-semibold leading-none text-paper ring-2 ring-paper lg:end-0.5 lg:top-0.5">{count}</span>}
          </button>
        </div>
      </div>
    </header>
  );

  return (
    <header className={`fixed inset-x-0 top-0 z-40 transition-transform duration-[250ms] ease-[cubic-bezier(0.23,1,0.32,1)] ${scroll === "top" ? "" : scroll === "down" && !menu ? "-translate-y-full" : "-translate-y-9"}`}>
      <AnnouncementBar />
      {/* Witte balk, licht doorschijnend: de pagina schuift er zacht onderdoor. */}
      <div className={`border-b border-line text-ink backdrop-blur-xl backdrop-saturate-150 ${menu ? "bg-paper" : "bg-paper/85"}`}>
        <div className="mx-auto max-w-[1440px]">
          <div className="relative flex h-14 items-center justify-between ps-5 pe-2 lg:ps-10 lg:pe-7">
            <Link href="/" aria-label="THOBY3, naar de homepage" className="inline-flex h-12 items-center">
              {/* Woordmerk 16-20px hoog (~76-95px breed): past op 320px naast vier 48px-knoppen. Het volledige embleem staat in de footer. */}
              <Logo className="h-[clamp(1rem,5vw,1.125rem)] text-ink" />
            </Link>

            <nav className="absolute left-1/2 hidden -translate-x-1/2 lg:block" aria-label="Hoofdmenu" onMouseLeave={() => setHover(null)}>
              <span ref={pill} aria-hidden style={{ opacity: 0 }}
                className="absolute inset-y-0 left-0 rounded-full bg-studio transition-[transform,width,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]" />
              <ul className="flex items-center">
                {nav.map((n) => (
                  <li key={n.id}>
                    <Link href={n.href} data-nav={n.id} onMouseEnter={() => setHover(n.id)} onFocus={() => setHover(n.id)} onBlur={() => setHover(null)}
                      aria-current={active === n.id && !hover ? "location" : undefined}
                      className={`tag relative block whitespace-nowrap px-3.5 py-2 transition-colors duration-200 ${active === n.id ? "text-ink" : "text-muted hover:text-ink"}`}>
                      <span className="relative">{n.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="flex items-center">
              {/* Eigen anker: de lijst hangt onder de knop. Op heel smalle telefoons past dat niet en lijnt hij uit met de balk. */}
              <div className="min-[380px]:relative"><LanguageMenu onOpen={() => setMenu(false)} /></div>
              <Wishlist onOpen={() => setMenu(false)} />
              <button className={ICON_BTN} onClick={() => { setMenu(false); setDrawerOpen(true); }} aria-label={`Winkelwagen, ${artikelen(count)}`}>
                <ShoppingBag size={18} />
                {count > 0 && (
                  <span key={bumped} className="bump num absolute end-1.5 top-2 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-ink px-1 text-[0.6875rem] font-semibold leading-none text-paper ring-2 ring-paper lg:end-0.5 lg:top-0.5">{count}</span>
                )}
              </button>
              <button ref={menuBtn} className={`${ICON_BTN} lg:hidden`} onClick={() => setMenu(!menu)} aria-label={menu ? "Sluit menu" : "Open menu"} aria-expanded={menu} aria-controls="mobiel-menu">
                {menu ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>

          {menuShown && (
            <nav id="mobiel-menu" className={`${menu ? "animate-[menu-in_200ms_var(--ease-out)]" : menuFade} max-h-[calc(100dvh-5.875rem)] overflow-y-auto overscroll-contain border-t border-line px-5 pb-6 pt-2 lg:hidden`} aria-label="Mobiel menu">
              {nav.map((n) => (
                <Link key={n.id} href={n.href} onClick={() => setMenu(false)} className="display block border-b border-line py-3.5 text-2xl last:border-0">{n.label}</Link>
              ))}
            </nav>
          )}
        </div>
      </div>
      {/* Onder het menu: de pagina gedimd; een tik erop sluit het menu. */}
      {menuShown && (
        <div aria-hidden onClick={() => setMenu(false)}
          className={`${menu ? "animate-[fade_200ms_ease-out]" : menuFade} absolute inset-x-0 top-full h-[100dvh] bg-board/30 lg:hidden`} />
      )}
    </header>
  );
}
