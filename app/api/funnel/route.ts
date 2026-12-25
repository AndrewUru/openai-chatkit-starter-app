import { isAdminRequest, isSameOrigin } from "@/lib/admin-auth";
import { isFunnelEvent, isFunnelSession, sanitizeFunnelProperties } from "@/lib/funnel-events";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
const MAX_BODY_BYTES = 2048;
const empty = (status = 204) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  const provider = process.env.FUNNEL_PROVIDER ?? "logs";
  if (provider === "off" || request.headers.get("dnt") === "1" || request.headers.get("sec-gpc") === "1") return empty();
  if (!isSameOrigin(request)) return empty(403);
  try { if (isAdminRequest(request)) return empty(); } catch { return empty(400); }
  const limited = rateLimit(request, "funnel");
  if (limited) return limited;
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return empty(413);
  const raw = await request.text().catch(() => "");
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return empty(413);
  let event: unknown, session: unknown, properties: unknown;
  try { ({ event, session, properties } = JSON.parse(raw)); } catch { return empty(400); }
  if (!isFunnelEvent(event) || !isFunnelSession(session)) return empty(400);
  const safeProperties = sanitizeFunnelProperties(properties);

  if (provider === "logs") {
    console.info("ESW_FUNNEL", JSON.stringify({ event, session, ...safeProperties }));
    return empty();
  }

  // Optional durable funnel for Hobby accounts. No article HTML, prompt, author,
  // client IP, URL or browser fingerprint is forwarded to the EU ingestion endpoint.
  const token = process.env.FUNNEL_POSTHOG_PROJECT_TOKEN?.trim();
  if (provider === "posthog" && token) {
    try {
      const response = await fetch("https://eu.i.posthog.com/i/v0/e", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: token, event, distinct_id: session, properties: {
          ...safeProperties, $process_person_profile: false, $geoip_disable: true,
        } }),
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) console.warn("ESW_FUNNEL delivery failed", response.status);
    } catch { console.warn("ESW_FUNNEL delivery unavailable"); }
  }
  return empty();
}
