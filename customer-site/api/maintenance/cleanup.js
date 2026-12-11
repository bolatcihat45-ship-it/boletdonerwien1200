import { secretMatches, validRetentionDays } from "../_lib/config.js";
import { deleteExpiredRecords, listRetryableNotifications } from "../_lib/order-store.js";
import { deliverOrderNotification } from "../_lib/notifications.js";

export default async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "GET") return response.status(405).json({ error: "Method not allowed" });
  if (!secretMatches(request.headers.authorization, process.env.CRON_SECRET)) return response.status(401).json({ error: "Unauthorized" });
  if (!validRetentionDays()) return response.status(503).json({ error: "ORDER_RETENTION_DAYS muss vor der Bereinigung festgelegt werden." });
  try {
    const deleted = await deleteExpiredRecords(Number(process.env.ORDER_RETENTION_DAYS));
    const pending = await listRetryableNotifications(10);
    const retried = await Promise.all(pending.map(async ({ order_id: orderId }) => ({
      orderId,
      ...(await deliverOrderNotification(orderId))
    })));
    return response.status(200).json({ ...deleted, notificationsChecked: retried.length, notifications: retried });
  } catch (error) {
    console.error("BOLET daily maintenance failed", { error: String(error?.message || "maintenance failed").slice(0, 200) });
    return response.status(503).json({ error: "Tägliche Bereinigung konnte nicht abgeschlossen werden." });
  }
}
