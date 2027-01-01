import assert from "node:assert/strict";
import test from "node:test";
import { onRequestPost } from "../functions/api/checkout.ts";
import { fullStreet, streetOnly } from "./address.ts";

// Nep-Mollie: onthoudt wat er verstuurd zou zijn; er gaat niets naar buiten.
async function order(fields) {
  const sent = [];
  globalThis.fetch = async (url, o = {}) => {
    sent.push(JSON.parse(o.body));
    return Response.json({ id: "tr_1", _links: { checkout: { href: "https://bank.test/" } } });
  };
  const body = { email: "a@b.nl", givenName: "A", familyName: "B", postalCode: "1234 AB", city: "Utrecht", country: "NL", method: "ideal", lines: [{ slug: "musk", qty: 1 }], ...fields };
  const res = await onRequestPost({ request: new Request("https://shop.test/api/checkout", { method: "POST", body: JSON.stringify(body) }), env: { MOLLIE_API_KEY: "test_x" } });
  return { status: res.status, street: sent[0]?.shippingAddress.streetAndNumber, billing: sent[0]?.billingAddress.streetAndNumber, calls: sent.length };
}

test("adres: het losse huisnummer gaat altijd mee, en nooit dubbel", async () => {
  for (const [streetAndNumber, houseNumber, want] of [
    ["Kerkstraat", "12", "Kerkstraat 12"], // de gemelde fout
    ["Kerkstraat 12", "12", "Kerkstraat 12"], // automatisch ingevuld door de browser
    ["Kerkstraat", "12 A-3", "Kerkstraat 12 A-3"],
    ["Kerkstraat 12 A-3", "12 A-3", "Kerkstraat 12 A-3"],
    ["Kerkstraat 12a", "12 A", "Kerkstraat 12 A"],
    ["Kerkstraat 12", "12 A-3", "Kerkstraat 12 A-3"],
    ["Kerkstraat 12 A-3", "12", "Kerkstraat 12 A-3"], // toevoeging alleen bij de straat getypt
    ["Kerkstraat 123", "12", "Kerkstraat 123 12"], // geen zelfde nummer: niets weggooien
    ["Plein 1944", "12", "Plein 1944 12"], // getal hoort bij de straatnaam
    ["1e Breeuwersstraat", "1", "1e Breeuwersstraat 1"],
    ["Plein 12 September", "12", "Plein 12 September 12"],
  ]) {
    const o = await order({ streetAndNumber, houseNumber });
    assert.deepEqual([o.street, o.billing], [want, want], `${streetAndNumber} + ${houseNumber}`);
  }
});

test("adres: Nederland zonder huisnummer wordt geweigerd, andere landen houden één veld", async () => {
  for (const houseNumber of [undefined, "", "A"]) {
    const o = await order({ streetAndNumber: "Kerkstraat", houseNumber });
    assert.deepEqual([o.status, o.calls], [400, 0]);
  }
  assert.equal((await order({ country: "BE", postalCode: "1000", streetAndNumber: "Nieuwstraat 5" })).street, "Nieuwstraat 5");
  assert.equal((await order({ country: "BE", postalCode: "1000", streetAndNumber: "Nieuwstraat 5", houseNumber: "12" })).street, "Nieuwstraat 5");
});

test("adres: nummer uit het straatveld halen, zodat een later gewijzigd nummer klopt", () => {
  assert.equal(streetOnly("Kerkstraat 12", "12"), "Kerkstraat");
  assert.equal(fullStreet(streetOnly("Kerkstraat 12", "12"), "14"), "Kerkstraat 14");
  assert.equal(streetOnly("Kerkstraat 12 A", "12"), "Kerkstraat 12 A", "de toevoeging zou anders verdwijnen");
  assert.equal(streetOnly("Plein 1944", ""), "Plein 1944");
});

test("methodes met alleen handmatige incasso worden geweigerd, Klarna niet", async () => {
  for (const method of ["riverty", "billink"]) {
    const o = await order({ streetAndNumber: "Kerkstraat", houseNumber: "12", method });
    assert.deepEqual([o.status, o.calls], [400, 0], method);
  }
  assert.equal((await order({ streetAndNumber: "Kerkstraat", houseNumber: "12", method: "klarna" })).status, 200);
});
