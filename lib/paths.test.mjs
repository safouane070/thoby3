import assert from "node:assert/strict";
import test from "node:test";
import { translateHtml } from "./translate-html.mjs";
import * as dicts from "./dicts.ts";
import { langOf, localPath, withoutLang } from "./paths.ts";
import { FOREIGN } from "./translate.ts";

test("adressen per taal", () => {
  for (const [href, to] of [["/", "/en"], ["/#collectie", "/en#collectie"], ["/product/musk?x=1", "/en/product/musk?x=1"], ["/afrekenen", "/afrekenen"], ["/de/product/musk", "/de/product/musk"], ["//x.nl", "//x.nl"], ["https://x.nl/", "https://x.nl/"]]) assert.equal(localPath(href, "en"), to);
  assert.equal(localPath("/product/musk", "nl"), "/product/musk");
  assert.deepEqual([langOf("/nl"), langOf("/english"), langOf("/en")], [undefined, undefined, "en"]);
  assert.deepEqual([withoutLang("/en"), withoutLang("/en/product/x"), withoutLang("/product/x")], ["/", "/product/x", "/product/x"]);
});

test("HTML vertalen: tekst, attributen en koppen per woord; scripts en translate=no blijven", () => {
  const t = (s) => ({ "Kies je kleur": "Pick colour", Maat: "Size & fit", Sluiten: "Close" })[s] ?? s;
  const html = '<html lang="nl" dir="ltr"><script>"Maat"</script><p title="Sluiten" class="[&amp;&gt;p]">Maat<!-- -->Maat</p><i translate="no"><b>Maat</b></i><h2 data-line="Kies je kleur"><b data-word="true">Kies</b> <b data-word="true">je</b> <b data-word="true">kleur</b></h2>Maat</html>';
  assert.equal(translateHtml(html, "ar", t), '<html lang="ar" dir="rtl"><script>"Maat"</script><p title="Close" class="[&amp;&gt;p]">Size &amp; fit<!-- -->Size &amp; fit</p><i translate="no"><b>Maat</b></i><h2 data-line="Kies je kleur"><b data-word="true">Pick</b> <b data-word="true">colour</b> <b data-word="true"></b></h2>Size &amp; fit</html>');
});

test("een vertaling nog eens vertalen verandert niets (de browser leest de al vertaalde HTML)", async () => {
  const wrong = [];
  // Deens en Noors "Betaling" is toevallig ook een Nederlandse sleutel; die staat alleen bij het afrekenen, en dat is niet vooraf vertaald.
  const onlyCheckout = new Set(["Betaling"]);
  for (const lang of FOREIGN) {
    const t = dicts.translatorFor(lang);
    for (const v of Object.values((await import(`../i18n/${lang}.json`)).default)) if (!onlyCheckout.has(v) && !/\{\d\}/.test(v) && t(t(v)) !== (lang === "ar" ? t(v) : v)) wrong.push(`${lang}: ${v} → ${t(t(v))}`);
  }
  assert.deepEqual(wrong, []);
});

test("taal wisselen stuurt nooit naar een andere site", () => {
  for (const p of ["/en//ander.nl", "//ander.nl", "/en///ander.nl"]) assert.equal(localPath(withoutLang(p), "nl"), "/ander.nl");
});
