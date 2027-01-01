// Controleert content/*.json vóór de build. Inhoud komt uit het CMS: een fout (verkeerd adres, ontbrekende foto,
// prijs of verzendland dat niet klopt) stopt de build, zodat Cloudflare de vorige werkende versie online houdt.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const read = (f) => JSON.parse(fs.readFileSync(path.join(root, "content", f), "utf8"));
const products = read("products.json");
const shop = read("shop.json");
const home = read("home.json");
const site = read("site.json");
const errors = [];
const fail = (msg) => errors.push(msg);
const image = (where, src) => {
  if (!src) return;
  if (!src.startsWith("/img/") || !fs.existsSync(path.join(root, "public", src))) fail(`${where}: foto ${src} bestaat niet in public/img`);
};

const CODES = new Set(shop.sizes.flatMap((s) => [`${s.label}-1`, `${s.label}-2`]));
const slugs = new Set();
for (const [i, p] of products.entries()) {
  const at = `Product ${i + 1} (${p.name ?? "zonder naam"})`;
  if (!p.name) fail(`${at}: naam ontbreekt`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug ?? "")) fail(`${at}: adres "${p.slug}" mag alleen kleine letters, cijfers en streepjes bevatten`);
  if (slugs.has(p.slug)) fail(`${at}: adres "${p.slug}" komt twee keer voor`);
  slugs.add(p.slug);
  if (!["thobe", "accessory"].includes(p.kind)) fail(`${at}: soort moet thobe of accessory zijn`);
  if (!(p.price > 0)) fail(`${at}: prijs ontbreekt`);
  if (p.compareAt != null && !(p.compareAt > p.price)) fail(`${at}: van-prijs moet hoger zijn dan de prijs (of leeg)`);
  for (const c of p.soldOutSizes ?? []) if (!CODES.has(c)) fail(`${at}: uitverkochte maat "${c}" bestaat niet (bijv. M-1)`);
  image(`${at}, productfoto`, p.images?.primary);
  if (!p.images?.primary) fail(`${at}: productfoto ontbreekt`);
  image(`${at}, sfeerfoto`, p.images?.lifestyle);
  image(`${at}, detailfoto`, p.images?.detail);
  if (!p.gallery?.length) fail(`${at}: geen foto's voor de productpagina`);
  for (const g of p.gallery ?? []) image(`${at}, galerij`, g);
}
// Het cadeau bij elke thobe: lib/order.ts zet deze twee gratis in elke bestelling.
for (const slug of ["musk", "siwak"]) if (!slugs.has(slug)) fail(`Product "${slug}" ontbreekt: hij hoort als cadeau bij elke thobe`);

// Verzending: afrekenen rekent hiermee (lib/order.ts). Landcode zoals op het paspoort (NL, BE, DE…).
const countries = new Set();
for (const c of shop.shipping ?? []) {
  const at = `Verzending naar ${c.name ?? c.country}`;
  if (!/^[A-Z]{2}$/.test(c.country ?? "")) fail(`${at}: landcode "${c.country}" moet twee hoofdletters zijn (bijv. BE)`);
  if (countries.has(c.country)) fail(`${at}: land komt twee keer voor`);
  countries.add(c.country);
  if (!c.name) fail(`${at}: naam ontbreekt`);
  if (!(c.price >= 0)) fail(`${at}: verzendkosten moeten een bedrag zijn (0 = gratis)`);
}
if (!countries.has("NL")) fail("Verzending: Nederland ontbreekt");

if (shop.fits.map((f) => f.id).sort().join() !== "broad,slim") fail("Pasvormen: de codes moeten slim en broad zijn");
if (new Set(shop.sizes.map((s) => s.label)).size !== shop.sizes.length) fail("Maten: een maat komt twee keer voor");
for (const k of ["rewardFrom", "giftValue", "giftBoxPrice"]) if (!(shop[k] >= 0)) fail(`Winkel: ${k} moet een bedrag zijn`);
if (typeof shop.showCompareAt !== "boolean") fail("Winkel: 'Van-prijs tonen' moet aan of uit staan");

// Maattabel: de maathulp rekent met de lichaamslengte, dus die moet leesbaar zijn en oplopen zonder gaten.
let prevMax = 0;
for (const s of shop.sizes) {
  const m = (s.bodyHeight ?? "").match(/^\s*(\d[.,]\d{2})\s*[–-]\s*(\d[.,]\d{2})\s*m\s*$/);
  if (!m) { fail(`Maat ${s.label}: lichaamslengte "${s.bodyHeight}" moet zo geschreven zijn: 1.70 – 1.78 m`); continue; }
  const [min, max] = [m[1], m[2]].map((v) => Math.round(parseFloat(v.replace(",", ".")) * 100));
  if (min >= max) fail(`Maat ${s.label}: van-lengte moet kleiner zijn dan tot-lengte`);
  if (prevMax && min > prevMax) fail(`Maat ${s.label}: er zit een gat in de maattabel (${prevMax} → ${min} cm)`);
  prevMax = max;
  for (const [k, label] of [["length", "lengte"], ["chestSlim", "borstbreedte slank"], ["chestBroad", "borstbreedte breed"], ["shouldersSlim", "schouders slank"], ["shouldersBroad", "schouders breed"], ["sleeveSlim", "mouw slank"], ["sleeveBroad", "mouw breed"]])
    if (s[k] && !/^\d{2,3}$/.test(String(s[k]).trim())) fail(`Maat ${s.label}: ${label} "${s[k]}" moet een getal in cm zijn (bijv. 112), of leeg`);
}

for (const [where, slug] of [["Homepagina, uitgelicht product", home.hero.featuredProduct], ["Homepagina, blok Geschenkdoos", home.box.product]])
  if (!slugs.has(slug)) fail(`${where}: product "${slug}" bestaat niet`);
image("Homepagina, grote foto", home.hero.image);
image("Homepagina, blok Geschenkdoos", home.box.image);
image("Homepagina, blok Geschenkdoos (doos in de hand)", home.box.imageHeld);
for (const p of home.fabric.properties) if (p.image) image(`Homepagina, stoffoto ${p.label}`, p.image);
for (const d of home.fabric.details) image(`Homepagina, detailfoto ${d.label}`, d.image);
for (const a of site.announcements) if (!["gift", "truck", "clock", "exchange"].includes(a.icon)) fail(`Aankondiging "${a.text}": onbekend icoon ${a.icon}`);
for (const [i, q] of (home.faq?.items ?? []).entries()) if (!q.q?.trim() || !q.a?.trim()) fail(`Veelgestelde vraag ${i + 1}: vraag en antwoord zijn allebei nodig`);
if (site.newsletter.action && !/^https:\/\//.test(site.newsletter.action)) fail("Nieuwsbrief: formulier-adres moet met https:// beginnen (of leeg)");
if (site.newsletter.action && !/^[\w\-[\]]+$/.test(site.newsletter.field ?? "")) fail("Nieuwsbrief: veldnaam voor e-mail ontbreekt (bijv. EMAIL)");

// Reviews: alleen echte klantreviews. Ze verschijnen op de site én als sterren in Google.
const reviews = read("reviews.json");
for (const [i, r] of reviews.entries()) {
  const at = `Review ${i + 1} (${r.name ?? "zonder naam"})`;
  if (!r.name?.trim()) fail(`${at}: naam ontbreekt`);
  if (!r.text?.trim()) fail(`${at}: tekst ontbreekt`);
  if (!Number.isInteger(r.rating) || r.rating < 1 || r.rating > 5) fail(`${at}: sterren moeten 1 t/m 5 zijn`);
  if (r.product && !slugs.has(r.product)) fail(`${at}: product "${r.product}" bestaat niet`);
  if (r.size && !CODES.has(r.size)) fail(`${at}: maat "${r.size}" bestaat niet (bijv. M-1)`);
  if (r.height && !(r.height >= 100 && r.height <= 250)) fail(`${at}: lengte moet in cm zijn (bijv. 182)`);
  if (r.date && !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) fail(`${at}: datum moet zo: 2026-10-20`);
}
if (home.reviews.url && !/^https:\/\//.test(home.reviews.url)) fail("Reviews: de Trustpilot-link moet met https:// beginnen (of leeg)");
if (home.reviews.url && !/^\d,\d$/.test(home.reviews.score ?? "")) fail("Reviews: TrustScore zo invullen: 4,6");
if (!/^\d{8,15}$/.test(site.contact.whatsapp)) fail("Contact: WhatsApp-nummer moet alleen cijfers met landcode zijn (bijv. 31641344799)");

// Juridische pagina's: de HTML uit het CMS wordt letterlijk getoond, dus alleen een vaste set tags en veilige links mag erin.
const legal = read("legal.json");
const TAGS = new Set(["h2", "h3", "p", "ul", "ol", "li", "strong", "b", "em", "i", "br", "a", "table", "thead", "tbody", "tr", "th", "td"]);
const RESERVED = new Set(["product", "img", "_img", "_next", "api", "afrekenen", ...fs.readdirSync(path.join(root, "i18n")).map((f) => f.slice(0, 2))]);
const legalSlugs = new Set();
for (const p of legal) {
  const at = `Juridische pagina "${p.title ?? p.slug}"`;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug ?? "") || RESERVED.has(p.slug)) fail(`${at}: ongeldig adres "${p.slug}"`);
  if (legalSlugs.has(p.slug)) fail(`${at}: adres "${p.slug}" komt twee keer voor`);
  legalSlugs.add(p.slug);
  if (!p.title) fail(`${at}: titel ontbreekt`);
  for (const [, close, name, attrs] of (p.body ?? "").matchAll(/<(\/?)([a-zA-Z0-9]+)([^>]*)>/g)) {
    const tag = name.toLowerCase();
    if (!TAGS.has(tag)) { fail(`${at}: <${tag}> is niet toegestaan`); continue; }
    if (close) continue;
    const rest = attrs.replace(/\s*\/$/, "");
    if (tag !== "a") { if (rest.trim()) fail(`${at}: <${tag}> mag geen attributen hebben (${rest.trim().slice(0, 40)})`); continue; }
    const found = [...rest.matchAll(/([a-zA-Z-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)];
    if (rest.replace(/([a-zA-Z-]+)\s*=\s*("[^"]*"|'[^']*')/g, "").trim()) fail(`${at}: onleesbare link-attributen`);
    for (const [, key, , dq, sq] of found) {
      const value = dq ?? sq ?? "";
      if (!["href", "title", "target", "rel"].includes(key.toLowerCase())) fail(`${at}: link-attribuut ${key} is niet toegestaan`);
      if (key.toLowerCase() === "href" && !/^(https?:|mailto:|tel:|\/|#)/i.test(value.trim())) fail(`${at}: link "${value.slice(0, 40)}" is niet toegestaan`);
    }
  }
}

// Wettelijk verplicht voor een webshop (art. 3:15d BW): bij de echte livegang een fout, op de preview een waarschuwing.
for (const [k, label] of [["name", "Bedrijfsnaam"], ["kvk", "KvK-nummer"], ["btw", "Btw-id"], ["address", "Vestigingsadres"]])
  if (!site.company?.[k]?.trim()) {
    const msg = `Bedrijfsgegevens: ${label} ontbreekt (verplicht voor livegang)`;
    if (process.env.SITE_LIVE === "true") fail(msg); else console.warn(`! ${msg}`);
  }

// Vertalingen (i18n/*.json, sleutel = de Nederlandse tekst): een gewijzigde tekst valt terug op Nederlands. Geen fout, wel een seintje.
const en = JSON.parse(fs.readFileSync(path.join(root, "i18n/en.json"), "utf8"));
const NOT_TEXT = new Set(["image", "imageHeld", "url", "slug", "product", "featuredProduct", "images", "gallery", "hex", "score", "date", "icon", "contact", "country", "days", "sizes", "kind", "id", "field", "company", "seo", "body"]);
const texts = (v, key) => NOT_TEXT.has(key) || !v ? [] : typeof v === "string" ? [v] : typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => texts(x, k)) : [];
const legalText = read("legal.json").flatMap((p) => p.body.replace(/&amp;/g, "&").split(/<[^>]+>/));
const untranslated = [...new Set([home, shop, site, products.map((p) => ({ ...p, name: "" })), read("reviews.json").map((r) => r.text), read("legal.json"), legalText].flatMap((v) => texts(v)))]
  .map((s) => s.replace(/\s+/g, " ").trim()).filter((s) => /[a-z]{3}/i.test(s) && !Object.hasOwn(en, s) && !/^\d+-\d+ werkdagen$/.test(s));
if (untranslated.length) console.warn(`! ${untranslated.length} tekst(en) zonder vertaling (blijven Nederlands in de andere talen):\n  - ${untranslated.map((s) => s.slice(0, 90)).join("\n  - ")}`);

if (errors.length) {
  console.error(`\nDe inhoud heeft ${errors.length} fout(en); de site is niet opnieuw gepubliceerd:\n- ${errors.join("\n- ")}\n`);
  process.exit(1);
}
console.log(`content: ${products.length} producten en alle teksten in orde`);
