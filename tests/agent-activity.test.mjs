import assert from "node:assert/strict";
import test from "node:test";
import { condenseActivities, createActivityTracker, toolOutputSources, uniqueSources, upsertActivity } from "../lib/agent-activity.ts";

function run(chunks) {
  let list = [];
  const track = createActivityTracker((activity) => { list = upsertActivity(list, activity); });
  chunks.forEach(track);
  return list;
}

test("a search goes from running to done with its real queries and sources", () => {
  const call = { type: "tool-call", toolCallId: "a", toolName: "web_search", input: {} };
  assert.deepEqual(run([call]), [{ id: "a", kind: "search", status: "running" }]);
  const [done] = run([call, { type: "tool-result", toolCallId: "a", output: {
    action: { type: "search", query: "mcp", queries: ["mcp", "mcp sdk"] },
    sources: [{ type: "url", url: "https://a.dev/x?utm_source=openai" }, { type: "url", url: "https://a.dev/x" }],
  } }]);
  assert.equal(done.status, "done");
  assert.deepEqual(done.queries, ["mcp", "mcp sdk"]);
  assert.deepEqual(done.sources, [{ url: "https://a.dev/x" }]);
});

test("consecutive reasoning is one step; a tool call in between starts another", () => {
  const think = [{ type: "reasoning-start" }, { type: "reasoning-end" }];
  assert.equal(run([...think, ...think]).length, 1);
  assert.deepEqual(run([...think, { type: "tool-call", toolCallId: "a" }, ...think]).map(({ kind }) => kind),
    ["think", "search", "think"]);
});

test("the trace hides finished reasoning and groups pages opened in a row", () => {
  const open = (id, url) => ({ id, kind: "open", status: "done", sources: [{ url }] });
  const think = { id: "t", kind: "think", status: "done" };
  const steps = condenseActivities([open("a", "https://a.dev/"), think, open("b", "https://a.dev/"), open("c", "https://b.dev/")]);
  assert.equal(steps.length, 1);
  assert.deepEqual(steps[0].sources.map(({ url }) => url), ["https://a.dev/", "https://b.dev/"]);
  assert.equal(condenseActivities([{ ...think, status: "running" }]).length, 1);
});

test("drops unusable or unsafe sources", () => {
  assert.deepEqual(toolOutputSources({ sources: [{ url: "javascript:alert(1)" }, { url: "no" }, { type: "api" }, null] }), []);
  assert.deepEqual(toolOutputSources(null), []);
  const source = { url: "https://a.dev/" };
  assert.equal(uniqueSources([{ sources: [source] }, { sources: [source] }, {}]).length, 1);
});
