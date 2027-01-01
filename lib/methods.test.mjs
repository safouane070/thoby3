import assert from "node:assert/strict";
import test from "node:test";
import { onRequestGet } from "../functions/api/methods.ts";

// Nep-Mollie en nep-cache: er gaat niets naar buiten.
function setup({ fail = false, ids = ["ideal"] } = {}) {
  const store = new Map();
  const calls = [];
  globalThis.caches = { default: { match: async (k) => store.get(k)?.clone(), put: async (k, r) => void store.set(k, r) } };
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (fail) return Response.json({ detail: "stuk" }, { status: 500 });
    return Response.json(String(url).endsWith("profiles/me")
      ? { id: "pfl_1" }
      : { _embedded: { methods: ids.map((id) => ({ id, description: id === "ideal" ? "iDEAL" : id, image: { svg: `https://x/${id}.svg` } })) } });
  };
  const get = async (query, env = {}) => {
    const waits = [];
    const res = await onRequestGet({ request: new Request(`https://shop.test/api/methods?${query}`), env: { MOLLIE_API_KEY: "test_x", ...env }, waitUntil: (p) => waits.push(p) });
    await Promise.all(waits);
    return res;
  };
  return { calls, get };
}

test("betaalmethodes: tweede keer uit de cache, ook met extra parameters", async () => {
  const { calls, get } = setup();
  const want = { methods: [{ id: "ideal", description: "iDEAL", image: "https://x/ideal.svg" }], profileId: "pfl_1", testmode: true };
  assert.deepEqual(await (await get("amount=4499&country=NL")).json(), want);
  assert.equal(calls.length, 2);
  assert.deepEqual(await (await get("amount=4499&country=NL&utm=x")).json(), want);
  assert.equal(calls.length, 2);
});

test("betaalmethodes: ander bedrag, land, taal of live-sleutel vraagt Mollie opnieuw", async () => {
  const { calls, get } = setup();
  const env = { MOLLIE_PROFILE_ID: "pfl_2" };
  await get("amount=4499&country=NL", env);
  await get("amount=5499&country=NL", env);
  await get("amount=4499&country=BE", env);
  await get("amount=4499&country=NL&lang=de", env);
  const live = await (await get("amount=4499&country=NL", { ...env, MOLLIE_API_KEY: "live_x" })).json();
  assert.equal(live.testmode, false);
  assert.equal(calls.length, 5);
});

test("betaalmethodes: fouten worden niet bewaard, ongeldige invoer gaat niet naar Mollie", async (t) => {
  t.mock.method(console, "error", () => {});
  const { calls, get } = setup({ fail: true });
  const env = { MOLLIE_PROFILE_ID: "pfl_2" };
  for (let i = 0; i < 2; i++) {
    const res = await get("amount=4499&country=NL", env);
    assert.equal(res.status, 502);
    assert.equal(res.headers.get("Cache-Control"), null);
  }
  assert.equal(calls.length, 2);
  assert.equal((await get("amount=abc&country=NL", env)).status, 400);
  assert.equal(calls.length, 2);
});

test("betaalmethodes: zonder sleutel een nette fout in plaats van een crash", async (t) => {
  t.mock.method(console, "error", () => {});
  const { get } = setup({ fail: true });
  const res = await get("amount=4499&country=NL", { MOLLIE_API_KEY: undefined });
  assert.equal(res.status, 502);
  assert.ok((await res.json()).error);
});

test("betaalmethodes: wat alleen handmatig incasseert staat er niet bij, Klarna wel", async () => {
  const { get } = setup({ ids: ["ideal", "riverty", "klarna", "billink"] });
  assert.deepEqual((await (await get("amount=4499&country=NL")).json()).methods.map((m) => m.id), ["ideal", "klarna"]);
});
