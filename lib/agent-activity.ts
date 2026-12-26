// What the AI is really doing while it works, taken from the model's own stream:
// nothing here is simulated, so the interface can only show steps that happened.

export type AgentSource = { url: string; title?: string };

export type AgentActivity = {
  id: string;
  kind: "search" | "open" | "think";
  status: "running" | "done";
  queries?: string[];
  sources?: AgentSource[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function cleanUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    for (const name of [...url.searchParams.keys()]) {
      if (name.startsWith("utm_")) url.searchParams.delete(name);
    }
    return url.toString();
  } catch {
    return null;
  }
}

/** Sources of a web_search result, without duplicates or tracking parameters. */
export function toolOutputSources(output: unknown): AgentSource[] {
  if (!isRecord(output) || !Array.isArray(output.sources)) return [];
  const found = new Map<string, AgentSource>();
  for (const source of output.sources) {
    const url = isRecord(source) ? cleanUrl(source.url) : null;
    if (!url || found.has(url)) continue;
    const title = isRecord(source) && typeof source.title === "string" ? source.title : undefined;
    found.set(url, title ? { url, title } : { url });
  }
  return [...found.values()];
}

/** Turns the chunks of a `streamText` call into activities; pass the result as `onChunk`. */
export function createActivityTracker(emit: (activity: AgentActivity) => void) {
  let thinkCount = 0;
  // Reasoning arrives in many short blocks: those in a row are shown as a single step.
  let thinkId: string | null = null;

  return (chunk: unknown) => {
    if (!isRecord(chunk)) return;
    if (chunk.type === "reasoning-start") {
      thinkId ??= `think-${++thinkCount}`;
      emit({ id: thinkId, kind: "think", status: "running" });
    } else if (chunk.type === "reasoning-end") {
      if (thinkId) emit({ id: thinkId, kind: "think", status: "done" });
    } else if (chunk.type === "tool-call" && typeof chunk.toolCallId === "string") {
      thinkId = null;
      emit({ id: chunk.toolCallId, kind: "search", status: "running" });
    } else if (chunk.type === "tool-result" && typeof chunk.toolCallId === "string") {
      const action = isRecord(chunk.output) && isRecord(chunk.output.action) ? chunk.output.action : {};
      const id = chunk.toolCallId;
      if (action.type === "openPage" || action.type === "findInPage") {
        const url = cleanUrl(action.url);
        emit({ id, kind: "open", status: "done", sources: url ? [{ url }] : [] });
        return;
      }
      const queries = (Array.isArray(action.queries) ? action.queries : [action.query]).filter(
        (query): query is string => typeof query === "string" && Boolean(query.trim())
      );
      emit({
        id,
        kind: "search",
        status: "done",
        queries: queries.slice(0, 4),
        sources: toolOutputSources(chunk.output).slice(0, 12),
      });
    }
  };
}

export function upsertActivity(list: AgentActivity[], next: AgentActivity): AgentActivity[] {
  return list.some(({ id }) => id === next.id)
    ? list.map((item) => (item.id === next.id ? next : item))
    : [...list, next];
}

/** What is worth reading in the trace: finished reasoning goes, pages opened in a row are one step. */
export function condenseActivities(activities: AgentActivity[]): AgentActivity[] {
  const steps: AgentActivity[] = [];
  for (const activity of activities) {
    if (activity.kind === "think" && activity.status === "done") continue;
    const previous = steps.at(-1);
    if (activity.kind === "open" && previous?.kind === "open") {
      steps[steps.length - 1] = { ...previous, sources: uniqueSources([previous, activity]) };
    } else {
      steps.push(activity);
    }
  }
  return steps;
}

export function activityLabel({ kind, status, sources }: AgentActivity): string {
  if (kind === "think") return status === "running" ? "Analizando la información" : "Información analizada";
  if (kind === "open") return (sources?.length ?? 0) > 1 ? "Páginas consultadas" : "Página consultada";
  return status === "running" ? "Buscando en internet" : "Búsqueda en internet";
}

export function uniqueSources(activities: AgentActivity[]): AgentSource[] {
  return [
    ...new Map(activities.flatMap(({ sources }) => sources ?? []).map((item) => [item.url, item])).values(),
  ];
}
