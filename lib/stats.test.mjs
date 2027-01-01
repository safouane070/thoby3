import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { onRequestPost } from "../functions/api/event.ts";
import { onRequestGet } from "../functions/api/stats.ts";

// D1 is SQLite: dezelfde SQL draait hier tegen een database in het geheugen.
const db = new DatabaseSync(":memory:");
const DB = { prepare: (sql, v = []) => ({
  bind: (...x) => DB.prepare(sql, x),
  run: async () => db.prepare(sql).run(...v),
  all: async () => ({ results: db.prepare(sql).all(...v) }),
}) };
const env = { DB, STATS_PASSWORD: "géheim:1" };
const event = async (step, origin = "https://shop.test") => (await onRequestPost({ env, request: new Request("https://shop.test/api/event", { method: "POST", body: step, headers: { Origin: origin } }) })).status;
const stats = (password) => onRequestGet({ env, request: new Request("https://shop.test/api/stats", { headers: password === undefined ? {} : { Authorization: `Basic ${Buffer.from(`x:${password}`).toString("base64")}` } }) });

test("statistiek: telt op, weigert onzin en zit achter een wachtwoord", async () => {
  assert.equal((await stats("géheim:1")).status, 200, "nog geen tabel is geen fout");
  for (let i = 0; i < 4; i++) assert.equal(await event("visit"), 204);
  assert.equal(await event("product"), 204);
  for (const bad of ["nope", "", "paid"]) assert.equal(await event(bad), 400, bad);
  assert.equal(await event("visit", "https://andere.site"), 400);
  assert.equal((await stats()).status, 401);
  assert.equal((await stats("fout")).status, 401);
  const html = await (await stats("géheim:1")).text();
  assert.match(html, /Site bezocht.*?<td>4<\/td>.*?Product bekeken.*?<td>1<\/td><td>25%<\/td>/s);
  assert.equal((await onRequestGet({ env: {}, request: new Request("https://shop.test/api/stats") })).status, 503);
});
