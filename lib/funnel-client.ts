"use client";

import { track } from "@vercel/analytics";
import { type FunnelEvent, sanitizeFunnelProperties } from "./funnel-events";

// In-memory only. No cookie, fingerprint or durable user identifier.
let session: string | undefined;

export function captureFunnel(event: FunnelEvent, properties?: Record<string, string>) {
  if (typeof window === "undefined" || navigator.doNotTrack === "1" ||
    (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return;
  try {
    const safeProperties = sanitizeFunnelProperties(properties);
    if (process.env.NEXT_PUBLIC_VERCEL_CUSTOM_EVENTS === "on") {
      track(event, safeProperties);
      return;
    }
    session ??= window.crypto.randomUUID();
    void fetch("/api/funnel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, session, properties: safeProperties }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Telemetry must never interrupt editing or publishing.
  }
}
