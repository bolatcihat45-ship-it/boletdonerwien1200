import { publicMenu } from "./_lib/order-domain.js";
import { getPublicStatus } from "./_lib/config.js";

export default function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "GET") return response.status(405).json({ error: "Method not allowed" });
  return response.status(200).json({ ...publicMenu(), websiteOrdersEnabled: getPublicStatus().orders.website });
}
