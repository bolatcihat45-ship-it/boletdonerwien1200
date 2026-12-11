import test from "node:test";
import assert from "node:assert/strict";
import { calculateOrder, formatPrice, isExplicitConfirmation, publicMenu, validatePickupRequest } from "../api/_lib/order-domain.js";

test("uses trusted catalogue prices and calculates line and order totals in cents", () => {
  const order = calculateOrder([
    { productId: "chicken-doner", quantity: 2 },
    { productId: "pizza-slice", quantity: 3 },
    { productId: "beef-doner", quantity: 1 }
  ]);
  assert.equal(order.totalCents, 2320);
  assert.deepEqual(order.items.map((item) => item.unitPriceCents), [550, 190, 650]);
  assert.deepEqual(order.items.map((item) => item.lineTotalCents), [1100, 570, 650]);
  assert.equal(formatPrice(order.totalCents), "23,20 €");
});

test("merges repeated product rows to one trusted line", () => {
  const order = calculateOrder([
    { productId: "pizza-slice", quantity: 1 },
    { productId: "pizza-slice", quantity: 2 }
  ]);
  assert.equal(order.items.length, 1);
  assert.equal(order.items[0].quantity, 3);
  assert.equal(order.totalCents, 570);
});

test("does not allow approximate Schnitzel price in automated orders", () => {
  assert.throws(() => calculateOrder([{ productId: "schnitzel", quantity: 1 }]), /ungefähr/);
});

test("rejects invented products, client prices, invalid quantities, and empty orders", () => {
  assert.throws(() => calculateOrder([{ productId: "cola", quantity: 1 }]), /nicht in der bestätigten Bestellkarte/);
  assert.throws(() => calculateOrder([{ productId: "chicken-doner", quantity: 1, unitPriceCents: 1 }]), /Unbekannte Produktdaten/);
  assert.throws(() => calculateOrder([{ productId: "chicken-doner", quantity: 0 }]), /Menge muss/);
  assert.throws(() => calculateOrder([]), /1 bis 20/);
});

test("pickup time accepts a caller phrase and rejects blank or oversized values", () => {
  assert.equal(validatePickupRequest("  in 20 Minuten "), "in 20 Minuten");
  assert.throws(() => validatePickupRequest("  "), /Abholzeit/);
  assert.throws(() => validatePickupRequest("x".repeat(101)), /Abholzeit/);
  assert.throws(() => validatePickupRequest("Lieferung in 20 Minuten"), /nur Selbstabholung/);
  assert.throws(() => validatePickupRequest("Teslimat in 20 Minuten"), /nur Selbstabholung/);
});

test("recognizes explicit Turkish and German confirmation phrases only", () => {
  for (const phrase of ["Ja", "Ja, das ist richtig", "GENAU!", "Evet", "Evet, lütfen", "Doğru", "Onaylıyorum"]) {
    assert.equal(isExplicitConfirmation(phrase), true, phrase);
  }
  for (const phrase of ["", "Vielleicht", "Ja, aber", "Nein", "Ich glaube schon", "evet ama hayır"]) {
    assert.equal(isExplicitConfirmation(phrase), false, phrase);
  }
});

test("server menu exposes real order prices and marks the approximate item unavailable", () => {
  const menu = publicMenu();
  const prices = new Map(menu.orderableProducts.map((item) => [item.id, item.priceCents]));
  assert.equal(prices.get("chicken-doner"), 550);
  assert.equal(prices.get("beef-doner"), 650);
  assert.equal(prices.get("pizza-slice"), 190);
  assert.equal(prices.get("white-cheese"), 80);
  assert.equal(prices.has("family-pizza"), false);
  assert.equal(menu.orderableProducts.length, 46);
  assert.equal(menu.notOrderable[0].name, "Schnitzel");
  assert.equal(menu.notOrderable[0].reason.includes("Preis nicht bestätigt"), true);
});
