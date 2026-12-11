import {
  claimNotification,
  getNotification,
  markNotificationFailed,
  markNotificationSent
} from "./order-store.js";
import { deliverWithOutbox, notificationText } from "./notification-delivery.js";

const store = {
  claim: claimNotification,
  get: getNotification,
  markSent: markNotificationSent,
  markFailed: markNotificationFailed
};

async function sendTelegram(order) {
  const response = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text: notificationText(order) }),
    signal: AbortSignal.timeout(8000)
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || payload?.ok !== true) {
    throw new Error(typeof payload?.description === "string" ? payload.description : `Telegram HTTP ${response.status}`);
  }
  return Number.isInteger(payload?.result?.message_id) ? payload.result.message_id : null;
}

export async function deliverOrderNotification(orderId) {
  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHAT_ID) {
    return { status: "pending", error: "Telegram is not configured." };
  }
  return deliverWithOutbox({
    orderId,
    store,
    send: sendTelegram,
    onError: (currentOrderId, context, error) => console.error("BOLET notification error", {
      orderId: currentOrderId,
      context,
      error: String(error?.message || "notification failed").replaceAll(process.env.TELEGRAM_BOT_TOKEN, "[redacted]").slice(0, 200)
    })
  });
}
