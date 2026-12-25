import assert from "node:assert/strict";
import test from "node:test";
import { eur, products } from "./products.ts";

test("eur schrijft bedragen precies zoals Intl.NumberFormat", () => {
  const intl = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" });
  for (const n of [0, 0.05, 5, 9.9, 44.99, 100, 999.99, 1000, 1234.5, 12345.67, 1234567.89, ...products.map((p) => p.price)]) {
    assert.equal(eur(n), intl.format(n).replace(/\s/g, ""));
  }
});
