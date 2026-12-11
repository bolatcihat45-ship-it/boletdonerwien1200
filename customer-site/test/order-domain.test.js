import test from "node:test";
import assert from "node:assert/strict";
import { calculateOrder, formatPrice, isExplicitConfirmation, publicMenu, validatePickupRequest } from "../api/_lib/order-domain.js";

test("uses trusted catalogue prices and calculates line and order totals in cents", () => {
  const order = calculateOrder([
    { productId: "chicken-doner", quantity: 2 },
    { productId: "pizza-slice", quantity: 3 },
    { productId: "beef-doner", quantity: 1 }
  ]);
  assert.equal(order.totalCents, 2170);
  assert.deepEqual(order.items.map((item) => item.unitPriceCents), [490, 200, 590]);
  assert.deepEqual(order.items.map((item) => item.lineTotalCents), [980, 600, 590]);
  assert.equal(formatPrice(order.totalCents), "21,70 €");
});

test("merges repeated product rows to one trusted line", () => {
  const order = calculateOrder([
    { productId: "pizza-slice", quantity: 1 },
    { productId: "pizza-slice", quantity: 2 }
  ]);
  assert.equal(order.items.length, 1);
  assert.equal(order.items[0].quantity, 3);
  assert.equal(order.totalCents, 600);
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
  assert.deepEqual(menu.orderableProducts.map((item) => item.priceCents), [490, 590, 200, 1800]);
  assert.equal(menu.notOrderable[0].name, "Schnitzel");
  assert.equal(menu.notOrderable[0].reason.includes("Preis nicht bestätigt"), true);
});
