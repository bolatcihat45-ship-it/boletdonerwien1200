import { channelConfigured, secretMatches } from "./_lib/config.js";
import { calculateOrder, displayOrder, isExplicitConfirmation, normalizeOptionalName, normalizeOptionalPhone, validatePickupRequest } from "./_lib/order-domain.js";
import { createWebsiteOrder } from "./_lib/order-store.js";
import { deliverOrderNotification } from "./_lib/notifications.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "POST") return response.status(405).json({ error: "Method not allowed" });
  if (!channelConfigured("website")) return response.status(503).json({ error: "Website-Bestellungen sind derzeit nicht aktiviert." });
  const origin = request.headers.origin;
  if (!origin || origin !== process.env.SITE_ORIGIN) return response.status(403).json({ error: "Unzulässiger Ursprung." });

  try {
    const body = request.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Ungültige Bestelldaten.");
    const allowed = new Set(["items", "pickupRequested", "customerName", "customerPhone", "idempotencyKey", "confirmationText"]);
    if (Object.keys(body).some((key) => !allowed.has(key))) throw new Error("Unbekannte Bestelldaten.");
    if (!UUID.test(body.idempotencyKey || "")) throw new Error("Ungültiger Bestellschlüssel.");
    if (!isExplicitConfirmation(body.confirmationText)) throw new Error("Die Bestellung wurde noch nicht ausdrücklich bestätigt.");

    const calculated = calculateOrder(body.items);
    const pickupRequested = validatePickupRequest(body.pickupRequested);
    const customerName = normalizeOptionalName(body.customerName);
    const customerPhone = normalizeOptionalPhone(body.customerPhone);
    const order = await createWebsiteOrder({
      idempotencyKey: body.idempotencyKey,
      sourceRef: body.idempotencyKey,
      ...calculated,
      pickupRequested,
      customerName,
      customerPhone
    });
    if (!order) throw new Error("Bestellung konnte nicht sicher gespeichert werden.");
    const notification = await deliverOrderNotification(order.id);
    return response.status(201).json({
      order: displayOrder({ ...order, notification_status: notification.status === "accepted_by_telegram" ? "sent" : "pending" }),
      saved: true
    });
  } catch (error) {
    const clientError = ["Ungültige", "Unbekannte", "Bitte", "Die Bestellung", "Die Menge", "Dieses Produkt", "Der Schnitzelpreis", "Bestellmenge", "Bestellnotiz", "Gewünschte", "Name", "Telefonnummer"].some((prefix) => String(error?.message).startsWith(prefix));
    if (clientError) return response.status(400).json({ error: error.message });
    console.error("BOLET website order failed", { error: String(error?.message || "order failed").slice(0, 200) });
    return response.status(503).json({ error: "Bestellung konnte nicht bestätigt werden. Bitte rufen Sie BOLET an." });
  }
}
