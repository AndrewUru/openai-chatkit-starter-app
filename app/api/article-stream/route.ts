import { createOpenAI } from "@ai-sdk/openai";
import { createActivityTracker } from "@/lib/agent-activity";
import { isAdminRequest } from "@/lib/admin-auth";
import { rateLimit } from "@/lib/rate-limit";
import { Output, stepCountIs, streamText } from "ai";
import {
  EDITORIAL_PUBLICATION_PROMPT,
  buildEditorialUserPrompt,
} from "@/lib/editorial-generation";
import { getRecentPostTitles } from "@/lib/wordpress-client";
import {
  editorialStreamSchema,
  type EditorialStreamEvent,
} from "@/lib/editorial-stream";

export const runtime = "nodejs";
export const maxDuration = 180;

type ArticleStreamInput = {
  input_as_text?: string;
  cover_prompt?: string;
};

export async function POST(request: Request) {
  const publicKey = process.env.PUBLIC_EXPERIMENT_KEY;
  if (!publicKey) {
    return new Response("Missing PUBLIC_EXPERIMENT_KEY.", { status: 500 });
  }

  const url = new URL(request.url);
  if (url.searchParams.get("key") !== publicKey) {
    return new Response("Acceso no autorizado", { status: 403 });
  }
  if (!isAdminRequest(request)) {
    const limited = rateLimit(request, "article");
    if (limited) return limited;
  }

  const body = (await request.json()) as ArticleStreamInput;
  const creativeBrief = body.input_as_text?.trim();
  const visualSignals = body.cover_prompt?.trim() || creativeBrief;
  if (!creativeBrief) {
    return new Response("La solicitud debe incluir input_as_text.", {
      status: 400,
    });
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return new Response("Missing OPENAI_API_KEY.", { status: 500 });
  }

  const apiBase =
    process.env.OPENAI_API_BASE?.trim()?.replace(/\/+$/, "") ||
    "https://api.openai.com";
  const textModel =
    process.env.OPENAI_TEXT_MODEL?.trim() || "gpt-5.6-luna";
  const openai = createOpenAI({
    apiKey,
    baseURL: `${apiBase}/v1`,
  });

  const publishedTitles = await getRecentPostTitles(30);
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: EditorialStreamEvent) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };

      try {
        let streamError: Error | null = null;
        const track = createActivityTracker((activity) => send({ type: "activity", activity }));
        const result = streamText({
          model: openai.responses(textModel),
          abortSignal: request.signal,
          system: EDITORIAL_PUBLICATION_PROMPT,
          prompt: buildEditorialUserPrompt(creativeBrief, visualSignals || creativeBrief, publishedTitles),
          tools: {
            web_search: openai.tools.webSearch({
              externalWebAccess: true,
              searchContextSize: "high",
              userLocation: {
                type: "approximate",
                country: "ES",
                timezone: "Europe/Madrid",
              },
            }),
          },
          prepareStep: ({ stepNumber }) => {
            send({ type: "status", phase: stepNumber === 0 ? "researching" : "writing" });
            return stepNumber === 0
              ? {
                  toolChoice: { type: "tool", toolName: "web_search" },
                  activeTools: ["web_search"],
                }
              : { toolChoice: "none", activeTools: [] };
          },
          stopWhen: stepCountIs(3),
          output: Output.object({ schema: editorialStreamSchema }),
          onChunk: ({ chunk }) => track(chunk),
          onError({ error }) {
            streamError =
              error instanceof Error ? error : new Error("La generación se interrumpió.");
            console.error("Error en el streaming editorial:", error);
          },
        });

        for await (const partial of result.partialOutputStream) {
          send({ type: "partial", data: partial });
        }

        if (streamError) throw streamError;

        const complete = editorialStreamSchema.parse(await result.output);
        send({ type: "done", data: complete });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "No se pudo completar la publicación.";
        send({ type: "error", message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
