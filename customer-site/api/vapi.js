import { channelConfigured, secretMatches } from "./_lib/config.js";
import { calculateOrder, displayOrder, isExplicitConfirmation, normalizeOptionalName, normalizeOptionalPhone, publicMenu, validatePickupRequest } from "./_lib/order-domain.js";
import { confirmPhoneDraft, createPhoneDraft } from "./_lib/order-store.js";
import { deliverOrderNotification } from "./_lib/notifications.js";

function safeToolError(error) {
  const message = String(error?.message || "");
  const callerSafe = [
    "Bitte 1 bis 20", "Menüposition ist ungültig", "Unbekannte Produktdaten", "Unbekannte Bestelldaten", "Dieses Produkt ist nicht",
    "Der Schnitzelpreis", "Die Menge muss", "Bestellmenge überschreitet", "Bitte gewünschte Abholzeit",
    "Gewünschte Abholzeit", "BOLET bietet nur Selbstabholung", "Name ist ungültig", "Name darf",
    "Telefonnummer ist ungültig", "Es liegt keine eindeutige Ja-Bestätigung vor"
  ].some((prefix) => message.startsWith(prefix));
  return callerSafe ? message : "Der Bestellvorgang ist gerade nicht verfügbar. Bitte rufen Sie BOLET unter +43 660 6980025 an.";
}

function getArguments(toolCall) {
  const value = toolCall?.function?.arguments;
  if (typeof value === "string") return JSON.parse(value);
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function rejectUnknownArguments(args, allowedKeys) {
  if (Object.keys(args).some((key) => !allowedKeys.has(key))) throw new Error("Unbekannte Bestelldaten.");
}

function normalizeCallPhone(call) {
  try {
    return normalizeOptionalPhone(call?.customer?.number ?? call?.customer?.phoneNumber ?? null);
  } catch {
    return null;
  }
}

async function handleTool(name, args, call) {
  if (name === "get_bolet_menu") return { result: publicMenu() };
  if (!channelConfigured("phone")) throw new Error("Die Telefonbestellung ist noch nicht aktiviert. Bitte rufen Sie das Geschäft direkt an.");
  const callId = call?.id;
  if (typeof callId !== "string" || !callId || callId.length > 120) throw new Error("Telefonat konnte nicht sicher zugeordnet werden.");

  if (name === "prepare_pickup_order") {
    rejectUnknownArguments(args, new Set(["items", "pickupRequested", "customerName"]));
    const calculated = calculateOrder(args.items);
    const pickupRequested = validatePickupRequest(args.pickupRequested);
    const customerName = normalizeOptionalName(args.customerName);
    const customerPhone = normalizeCallPhone(call);
    const draft = await createPhoneDraft({ callId, ...calculated, pickupRequested, customerName, customerPhone });
    return {
      result: {
        status: "draft_ready_not_saved_as_order",
        draftId: draft.id,
        items: calculated.items,
        totalCents: calculated.totalCents,
        pickupRequested,
        pickupStatus: "awaiting_shop_confirmation",
        nextStep: "Read the complete order, total, and requested pickup time aloud. Say pickup time is not yet confirmed. Then ask whether this is correct. Do not save before explicit yes."
      }
    };
  }

  if (name === "confirm_pickup_order") {
    rejectUnknownArguments(args, new Set(["draftId", "customerConfirmationText"]));
    if (!isExplicitConfirmation(args.customerConfirmationText)) throw new Error("Es liegt keine eindeutige Ja-Bestätigung vor. Lies die Zusammenfassung vor und frage erneut.");
    const order = await confirmPhoneDraft({
      draftId: args.draftId,
      callId,
      customerName: null,
      customerPhone: normalizeCallPhone(call)
    });
    if (!order) throw new Error("Der Bestellentwurf ist abgelaufen oder ungültig. Bitte erfasse die Bestellung erneut.");
    const notification = await deliverOrderNotification(order.id);
    return {
      result: {
        status: "order_saved_after_customer_confirmation",
        saved: true,
        ...displayOrder({ ...order, notification_status: notification.status === "accepted_by_telegram" ? "sent" : "pending" }),
        pickupNotice: "The customer requested this pickup time. The shop has not confirmed availability.",
        notificationNotice: notification.status === "accepted_by_telegram"
          ? "Telegram accepted the notification request; this does not confirm that it was read."
          : "Order is saved. Telegram did not confirm notification delivery; it is queued for retry. Do not claim the shop has been notified."
      }
    };
  }

  throw new Error("Unbekanntes BOLET-Bestellwerkzeug.");
}

export default async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "POST") return response.status(405).json({ error: "Method not allowed" });
  if (!secretMatches(request.headers.authorization, process.env.VAPI_WEBHOOK_TOKEN)) return response.status(401).json({ error: "Unauthorized" });
  const message = request.body?.message;
  if (message?.type !== "tool-calls" || !Array.isArray(message.toolCallList)) return response.status(200).json({ received: true });

  const results = [];
  for (const toolCall of message.toolCallList) {
    try {
      const args = getArguments(toolCall);
      const handled = await handleTool(toolCall?.function?.name, args, message.call);
      results.push({ toolCallId: toolCall.id, result: JSON.stringify(handled.result) });
    } catch (error) {
      console.error("BOLET voice tool failed", {
        tool: String(toolCall?.function?.name || "unknown").slice(0, 80),
        callId: String(message.call?.id || "").slice(0, 120),
        error: String(error?.message || "tool failed").slice(0, 200)
      });
      results.push({ toolCallId: toolCall.id, error: safeToolError(error).slice(0, 240) });
    }
  }
  return response.status(200).json({ results });
}
