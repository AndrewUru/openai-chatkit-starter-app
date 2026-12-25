import assert from "node:assert/strict";
import test from "node:test";
import { isFunnelEvent, isFunnelSession, sanitizeFunnelProperties } from "../lib/funnel-events.ts";
import { IDEA_TERRITORIES, IDEA_TWISTS } from "../lib/idea-discovery.ts";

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

test("accepts every wheel territory and twist", () => {
  for (const { id } of IDEA_TERRITORIES) assert.deepEqual(sanitizeFunnelProperties({ territory: id }), { territory: id });
  for (const { id } of IDEA_TWISTS) assert.deepEqual(sanitizeFunnelProperties({ twist: id }), { twist: id });
});
