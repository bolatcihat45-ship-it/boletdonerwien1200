import { formatPrice } from "./order-domain.js";

function safeText(value, fallback) {
  return typeof value === "string" && value.trim() ? value.replace(/[\r\n\t]+/g, " ").trim() : fallback;
}

export function notificationText(order) {
  const number = String(order.order_number).padStart(6, "0");
  const lines = order.items.flatMap((item) => [
    `• ${item.quantity} × ${item.name} — ${formatPrice(item.unitPriceCents)} = ${formatPrice(item.lineTotalCents)}`,
    ...(item.notes ? [`  Notiz: ${safeText(item.notes, "")}`] : [])
  ]);
  return [
    `BOLET · Abholbestellung #${number}`,
    "",
    "Produkte:",
    ...lines,
    "",
    `Gesamt: ${formatPrice(Number(order.total_cents))}`,
    `Gewünschte Abholung: ${safeText(order.pickup_requested, "Nicht angegeben")} (noch vom Geschäft zu bestätigen)`,
    `Quelle: ${order.source === "phone" ? "Telefon" : "Website"}`,
    `Name: ${safeText(order.customer_name, "Nicht angegeben")}`,
    `Telefon: ${safeText(order.customer_phone, "Nicht angegeben")}`
  ].join("\n");
}

export async function deliverWithOutbox({ orderId, store, send, onError = () => {} }) {
  let claimed;
  try {
    claimed = await store.claim(orderId);
    if (!claimed) {
      const current = await store.get(orderId);
      return { status: current?.status === "sent" ? "accepted_by_telegram" : "pending" };
    }
  } catch (error) {
    onError(orderId, "Could not claim notification", error);
    return { status: "pending" };
  }

  try {
    const order = await store.get(orderId);
    if (!order) throw new Error("Order notification row was not found.");
    const messageId = await send(order);
    await store.markSent(orderId, messageId);
    return { status: "accepted_by_telegram" };
  } catch (error) {
    const reason = String(error?.message || "Notification failed").slice(0, 500);
    try {
      await store.markFailed(orderId, reason, claimed.attempt_count);
    } catch (recordError) {
      onError(orderId, "Could not record notification failure", recordError);
    }
    onError(orderId, reason, error);
    return { status: "pending" };
  }
}
