import test from "node:test";
import assert from "node:assert/strict";
import { deliverWithOutbox, notificationText } from "../api/_lib/notification-delivery.js";

const exampleOrder = {
  order_number: "42",
  source: "phone",
  items: [{ name: "Tavuk Döner Sandviç", quantity: 2, unitPriceCents: 550, lineTotalCents: 1100 }],
  total_cents: 1100,
  pickup_requested: "in 20 Minuten",
  customer_name: null,
  customer_phone: "+436601234567"
};

function createStore(overrides = {}) {
  const calls = [];
  return {
    calls,
    claim: async () => { calls.push("claim"); return { attempt_count: 1 }; },
    get: async () => { calls.push("get"); return { ...exampleOrder, status: "sending" }; },
    markSent: async (id, messageId) => { calls.push(["sent", id, messageId]); },
    markFailed: async (id, reason, attempts) => { calls.push(["failed", id, reason, attempts]); },
    ...overrides
  };
}

test("Telegram notification contains order number, quantities, total, pickup, source and customer phone", () => {
  const message = notificationText(exampleOrder);
  for (const value of ["#000042", "2 × Tavuk Döner Sandviç", "5,50 € = 11,00 €", "Gesamt: 11,00 €", "in 20 Minuten", "Telefon", "+436601234567", "noch vom Geschäft zu bestätigen"]) {
    assert.equal(message.includes(value), true, value);
  }
});

test("successful Telegram acceptance marks the outbox row sent", async () => {
  const store = createStore();
  const result = await deliverWithOutbox({ orderId: "order-1", store, send: async () => 777 });
  assert.deepEqual(result, { status: "accepted_by_telegram" });
  assert.deepEqual(store.calls.at(-1), ["sent", "order-1", 777]);
});

test("Telegram failure leaves the order pending and schedules a recorded retry", async () => {
  const store = createStore();
  const errors = [];
  const result = await deliverWithOutbox({
    orderId: "order-2", store,
    send: async () => { throw new Error("Telegram rejected request"); },
    onError: (...args) => errors.push(args)
  });
  assert.deepEqual(result, { status: "pending" });
  assert.equal(store.calls.some((call) => Array.isArray(call) && call[0] === "failed" && call[1] === "order-2"), true);
  assert.equal(errors.length, 1);
});

test("already sent orders are not sent again", async () => {
  const store = createStore({
    claim: async () => null,
    get: async () => ({ status: "sent" })
  });
  let sendCount = 0;
  const result = await deliverWithOutbox({ orderId: "order-3", store, send: async () => { sendCount += 1; } });
  assert.deepEqual(result, { status: "accepted_by_telegram" });
  assert.equal(sendCount, 0);
});

test("database errors during notification claim do not make a saved order look unsaved", async () => {
  const errors = [];
  const result = await deliverWithOutbox({
    orderId: "order-4",
    store: createStore({ claim: async () => { throw new Error("database offline"); } }),
    send: async () => { throw new Error("must not send"); },
    onError: (...args) => errors.push(args)
  });
  assert.deepEqual(result, { status: "pending" });
  assert.equal(errors.length, 1);
});
