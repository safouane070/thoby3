import assert from "node:assert/strict";
import test from "node:test";
import { signShip } from "../functions/_mail.ts";
import { onRequest } from "../functions/api/ship.ts";

// Nep-Mollie en nep-Resend: er gaat niets naar buiten.
const env = { MOLLIE_API_KEY: "test_x", RESEND_API_KEY: "x", ORDER_EMAIL: "winkel@x.nl" };
function setup(status = "paid") {
  const mails = [];
  const payment = { id: "tr_1", status, amount: { value: "44.99" }, metadata: { order: "T3-1", lang: "en", mailed: true }, lines: [], shippingAddress: { givenName: "<b>A", familyName: "B", city: "X", email: "klant@x.nl" } };
  globalThis.fetch = async (url, o = {}) => {
    const body = o.body && JSON.parse(o.body);
    if (String(url).includes("resend")) mails.push(body);
    else if (o.method === "PATCH") payment.metadata = body.metadata;
    return Response.json(structuredClone(payment));
  };
  return { mails, payment };
}
const call = async (sig, url) => {
  const body = new FormData();
  if (url !== undefined) body.set("url", url);
  return onRequest({ env, request: new Request(`https://shop.test/api/ship?id=tr_1&sig=${sig}`, url === undefined ? {} : { method: "POST", body }) });
};

test("verzendlink: zonder geldige handtekening gebeurt er niets", async () => {
  const { mails } = setup();
  for (const sig of ["", "x", "0".repeat(64), await signShip(env, "tr_2")]) assert.equal((await call(sig, "https://postnl.nl/abc")).status, 403);
  assert.equal(mails.length, 0);
});

test("verzendlink: openen verstuurt niets, versturen mailt de klant in zijn taal", async () => {
  const { mails, payment } = setup();
  const sig = await signShip(env, "tr_1");
  const html = await (await call(sig)).text();
  assert.ok(!html.includes("<b>A"), "naam van de klant is ontsmet");
  assert.equal(mails.length, 0);
  for (const bad of ["", "javascript:alert(1)", "http://x.nl/a", "https://"]) assert.equal((await call(sig, bad)).status, 400, bad);
  assert.equal(mails.length, 0);
  assert.equal((await call(sig, 'https://postnl.nl/t?a=1&b="2')).status, 200);
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, "klant@x.nl");
  assert.equal(mails[0].subject, "Your order T3-1 is on its way");
  assert.ok(mails[0].html.includes('href="https://postnl.nl/t?a=1&#38;b=&#34;2"'));
  assert.ok(payment.metadata.shipped && payment.metadata.mailed === true, "de rest van de gegevens blijft");
});

test("verzendlink: een terugbetaalde of open bestelling krijgt geen mail", async () => {
  const { mails } = setup("expired");
  assert.equal((await call(await signShip(env, "tr_1"), "https://postnl.nl/abc")).status, 409);
  assert.equal(mails.length, 0);
});
