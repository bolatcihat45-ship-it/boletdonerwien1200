import { secretMatches } from "../_lib/config.js";
import { listRetryableNotifications } from "../_lib/order-store.js";
import { deliverOrderNotification } from "../_lib/notifications.js";

export default async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "POST") return response.status(405).json({ error: "Method not allowed" });
  if (!secretMatches(request.headers.authorization, process.env.ADMIN_SECRET)) return response.status(401).json({ error: "Unauthorized" });
  try {
    const pending = await listRetryableNotifications(10);
    const results = await Promise.all(pending.map(async ({ order_id: orderId }) => ({
      orderId,
      ...(await deliverOrderNotification(orderId))
    })));
    return response.status(200).json({ checked: results.length, results });
  } catch (error) {
    console.error("BOLET notification retry failed", { error: String(error?.message || "retry failed").slice(0, 200) });
    return response.status(503).json({ error: "Benachrichtigungen konnten nicht geprüft werden." });
  }
}
