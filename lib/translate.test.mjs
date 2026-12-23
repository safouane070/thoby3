import assert from "node:assert/strict";
import test from "node:test";
import ar from "../i18n/ar.json";
import de from "../i18n/de.json";
import en from "../i18n/en.json";
import es from "../i18n/es.json";
import fr from "../i18n/fr.json";
import da from "../i18n/da.json";
import it from "../i18n/it.json";
import no from "../i18n/no.json";
import { mollieLocale, translator } from "./translate.ts";

test("elke taal heeft dezelfde teksten en dezelfde invulplekken", () => {
  for (const [lang, dict] of Object.entries({ de, fr, it, da, es, no, ar })) assert.deepEqual(Object.keys(dict), Object.keys(en), lang);
  for (const [lang, dict] of Object.entries({ en, de, fr, it, da, es, no, ar })) for (const [nl, to] of Object.entries(dict)) {
    const want = nl.split("{}").slice(1).map((_, i) => `{${i + 1}}`);
    assert.deepEqual([...new Set(to.match(/\{\d\}/g))].sort(), want, `${lang}: ${nl}`);
  }
});

test("losse tekst, patronen en geneste stukken", () => {
  const t = translator("en", en);
  assert.equal(t("Maat "), "Size ", "witruimte blijft: React zet de maat er los achter");
  assert.equal(t("Thobe White Desert, maat M, Slank toegevoegd aan je winkelwagen."), "Thobe White Desert, size M, Slim added to your basket.");
  assert.equal(t("Thobe White Desert (Maat M-1, slank, in de geschenkdoos)"), "Thobe White Desert (Size M-1, slim, in the gift box)");
  assert.equal(t("Bestellen en betalen · €49,99"), "Order and pay · €49.99");
  assert.equal(translator("de", de)("€49,99"), "€49,99");
  assert.equal(t("Nieuwe CMS-tekst"), "Nieuwe CMS-tekst");
  assert.equal(t("constructor"), "constructor");
});

test("Mollie-taal: alleen bekende waarden", () => {
  assert.equal(mollieLocale("fr"), "fr_FR");
  assert.equal(mollieLocale("ar"), "en_GB");
  for (const v of [undefined, "xx", "constructor", {}]) assert.equal(mollieLocale(v), "nl_NL");
});

test("Arabisch: getallen blijven leesbaar in een zin van rechts naar links", () => {
  const t = translator("ar", ar);
  assert.equal(t("€44,99"), "\u2066€44.99\u2069");
  assert.equal(t("187–195"), "\u2066187–195\u2069");
  assert.equal(t("M-1"), "M-1", "maatcode is al één stuk");
  assert.equal(t("Bestellen en betalen · €44,99").match(/\u2066/g).length, 1, "niet dubbel ingepakt");
  assert.ok(t("Vanaf €50 is verzending gratis binnen Nederland en de EU.").includes("\u2066€50\u2069"));
  assert.equal(translator("ar", {})("vanaf €50."), "vanaf \u2066€50\u2069.", "de punt hoort bij de zin");
});

test("prijzen, dagen en maten in een vertaling zijn die van het Nederlands", () => {
  const numbers = (s) => (s.replace(/\{\d?\}|\u200e|\u200f/g, "").replace(/(\d+) h\b/g, "$1:00").match(/\d+(?:[:.]\d+)*/g) ?? []).sort().join();
  // Arabisch schrijft "1 artikel" en "2 dagen" als woord.
  const asWord = new Set(["1 artikel", Object.keys(ar).find((k) => k.includes("binnen 2 dagen teruggestort"))]);
  for (const [lang, dict] of Object.entries({ en, de, fr, it, da, es, no, ar })) for (const [nl, to] of Object.entries(dict))
    if (!(lang === "ar" && asWord.has(nl))) assert.equal(numbers(to), numbers(nl), `${lang}: ${nl}`);
});
