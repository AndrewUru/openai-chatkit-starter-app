import assert from "node:assert/strict";
import test from "node:test";
import { isFunnelEvent, isFunnelSession, sanitizeFunnelProperties } from "../lib/funnel-events.ts";

test("recognizes known funnel steps and refuses arbitrary names", () => {
  assert.equal(isFunnelEvent("article_started"), true);
  assert.equal(isFunnelEvent("community_publish_result"), true);
  assert.equal(isFunnelEvent("unknown"), false);
  assert.equal(isFunnelEvent(null), false);
});

test("keeps only finite, non-content event attributes", () => {
  assert.deepEqual(sanitizeFunnelProperties({ source: "example", status: "published", category: "moderacion",
    prompt: "private idea", name: "Private author", url: "https://example.com", categories: "free text" }),
  { source: "example", status: "published", category: "moderacion" });
  assert.deepEqual(sanitizeFunnelProperties({ status: "any text", source: [], category: "unknown" }), {});
  assert.deepEqual(sanitizeFunnelProperties(null), {});
});

test("allows a random UUID instead of emails or other personal identifiers", () => {
  assert.equal(isFunnelSession("15d1506d-3069-4c72-97cf-f680d3bfdd4b"), true);
  assert.equal(isFunnelSession("private@example.com"), false);
  assert.equal(isFunnelSession("anything"), false);
});
