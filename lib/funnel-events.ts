export const FUNNEL_EVENTS = [
  "studio_view", "example_selected", "idea_started", "idea_generated", "idea_failed",
  "article_started", "article_generated", "article_failed", "article_cancelled",
  "cover_requested", "cover_generated", "cover_failed", "article_copied",
  "article_downloaded", "community_publish_attempt", "community_publish_result",
] as const;

export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];

const allowedValues: Record<string, readonly string[]> = {
  example: ["tutorial", "opinion", "project"],
  source: ["manual", "example", "wheel", "generated", "unsplash"],
  // Wheel outcome. tests/funnel-events.test.mjs keeps both lists in step with idea-discovery.
  territory: ["tutorial", "opinion", "trend", "case-study", "discovery", "experiment"],
  twist: ["al-reves", "sin-jerga", "veinte-euros", "receta", "juicio", "detective", "none"],
  answers: ["0", "1", "2"],
  status: ["published", "rejected", "error", "disabled", "limit", "network_error"],
  community: ["available", "unavailable"],
  category: ["longitud", "moderacion", "spam_o_promocion", "difamacion_o_acusaciones",
    "contenido_peligroso", "datos_personales", "odio_o_acoso", "contenido_sexual",
    "desinformacion_evidente", "fuera_de_tematica", "calidad_insuficiente", "enlaces_sospechosos",
    "manipulacion_de_instrucciones"],
};

export function sanitizeFunnelProperties(input: unknown): Record<string, string> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const result: Record<string, string> = {};
  for (const [key, values] of Object.entries(allowedValues)) {
    const value = (input as Record<string, unknown>)[key];
    if (typeof value === "string" && values.includes(value)) result[key] = value;
  }
  return result;
}

export function isFunnelEvent(value: unknown): value is FunnelEvent {
  return typeof value === "string" && (FUNNEL_EVENTS as readonly string[]).includes(value);
}

export function isFunnelSession(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
}
