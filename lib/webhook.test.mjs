import assert from "node:assert/strict";
import test from "node:test";
import { onRequestPost } from "../functions/api/mollie-webhook.ts";

// Nep-Mollie en nep-Resend: er gaat niets naar buiten.
function setup() {
  const sent = { "winkel@x.nl": 0, "klant@x.nl": 0 };
  const state = { customerMail: true };
  const payment = { id: "tr_1", status: "paid", amount: { value: "44.99" }, metadata: { order: "T3-1", lang: "nl" }, lines: [], shippingAddress: { givenName: "A", familyName: "B", email: "klant@x.nl" }, _links: {} };
  globalThis.fetch = async (url, o = {}) => {
    const body = o.body && JSON.parse(o.body);
    if (String(url).includes("resend")) {
      if (body.to === "klant@x.nl" && !state.customerMail) return Response.json({ message: "ongeldig adres" }, { status: 422 });
      sent[body.to]++;
    } else if (o.method === "PATCH") payment.metadata = body.metadata;
    return Response.json(structuredClone(payment));
  };
  const hook = async () => {
    const body = new FormData();
    body.set("id", "tr_1");
    return (await onRequestPost({ request: new Request("https://shop.test/", { method: "POST", body }), env: { MOLLIE_API_KEY: "test_x", RESEND_API_KEY: "x", ORDER_EMAIL: "winkel@x.nl" } })).status;
  };
  return { sent, state, hook, payment };
}

test("ordermail: mislukt de klantmail, dan krijgt de winkel er toch maar één", async (t) => {
  t.mock.method(console, "error", () => {});
  const { sent, state, hook, payment } = setup();
  state.customerMail = false;
  for (let i = 0; i < 3; i++) assert.equal(await hook(), 500);
  assert.deepEqual(sent, { "winkel@x.nl": 1, "klant@x.nl": 0 });
  // Mollie probeert het opnieuw en nu lukt het: de klant krijgt hem alsnog, de rest van de gegevens blijft bewaard.
  state.customerMail = true;
  assert.equal(await hook(), 200);
  assert.equal(await hook(), 200);
  assert.deepEqual(sent, { "winkel@x.nl": 1, "klant@x.nl": 1 });
  assert.deepEqual(payment.metadata, { order: "T3-1", lang: "nl", mailed: true });
});
