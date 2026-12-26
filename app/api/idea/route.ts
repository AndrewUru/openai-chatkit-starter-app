import { createOpenAI } from "@ai-sdk/openai";
import { createActivityTracker, toolOutputSources } from "@/lib/agent-activity";
import { isAdminRequest } from "@/lib/admin-auth";
import { rateLimit } from "@/lib/rate-limit";
import { Output, stepCountIs, streamText } from "ai";
import { z } from "zod";
import {
  findIdeaTerritory,
  findIdeaTwist,
  type IdeaStreamEvent,
  pickIdeaBeat,
} from "@/lib/idea-discovery";
import { getRecentPostTitles } from "@/lib/wordpress-client";

export const runtime = "nodejs";
export const maxDuration = 90;

const requestSchema = z.object({
  territory: z.string().min(1).max(40),
  twist: z.string().max(40).optional(),
  // Ideas this visitor has already been shown, so the next spin moves on.
  avoid: z.array(z.string().max(200)).max(20).optional(),
});

const ideaSchema = z.object({
  title: z
    .string()
    .min(12)
    .max(180)
    .describe(
      "Titular de menos de 100 caracteres, editorial completo, específico y atractivo, sin clickbait ni una preposición suelta al final."
    ),
  signal: z
    .string()
    .min(12)
    .max(260)
    .describe("Una frase completa de menos de 120 caracteres que explique por qué esta idea importa ahora."),
  prompt: z
    .string()
    .min(60)
    .max(1600)
    .describe("Briefing autónomo y terminado, de unas 80 palabras, para escribir el artículo investigado."),
});

/** Web search leaves inline markdown citations behind; sources are already returned apart. */
function stripCitations(text: string): string {
  return text
    .replace(/\s*\(\[[^\]]*\]\([^)]*\)\)/g, "")
    .replace(/\[([^\]]*)\]\(https?:[^)]*\)/g, "$1")
    .trim();
}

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
    const limited = rateLimit(request, "idea");
    if (limited) return limited;
  }

  const parsed = requestSchema.safeParse(await request.json());
  if (!parsed.success) {
    return new Response("El territorio editorial no es válido.", { status: 400 });
  }

  const territory = findIdeaTerritory(parsed.data.territory);
  if (!territory) {
    return new Response("El territorio editorial no existe.", { status: 400 });
  }

  const twist = findIdeaTwist(parsed.data.twist);

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return new Response("Missing OPENAI_API_KEY.", { status: 500 });
  }

  const apiBase =
    process.env.OPENAI_API_BASE?.trim()?.replace(/\/+$/, "") ||
    "https://api.openai.com";
  const textModel = process.env.OPENAI_TEXT_MODEL?.trim() || "gpt-5.6-luna";
  const openai = createOpenAI({ apiKey, baseURL: `${apiBase}/v1` });
  const beat = pickIdeaBeat();
  const recentTitles = await getRecentPostTitles(30);
  const alreadyCovered = [
    ...new Set([...recentTitles, ...(parsed.data.avoid ?? [])]),
  ].slice(0, 45);
  const today = new Intl.DateTimeFormat("es-ES", { dateStyle: "long" }).format(
    new Date()
  );

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: IdeaStreamEvent) => {
        // The visitor may have left: there is nobody to write to.
        if (!request.signal.aborted) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      const track = createActivityTracker((activity) => send({ type: "activity", activity }));

      try {
        let streamError: unknown;
        const result = streamText({
          abortSignal: request.signal,
          onChunk: ({ chunk }) => track(chunk),
          onError({ error }) {
            streamError = error;
          },
          model: openai.responses(textModel),
          tools: {
            web_search: openai.tools.webSearch({
              externalWebAccess: true,
              searchContextSize: "medium",
              userLocation: {
                type: "approximate",
                country: "ES",
                timezone: "Europe/Madrid",
              },
            }),
          },
          prepareStep: ({ stepNumber }) =>
            stepNumber === 0
              ? {
                  toolChoice: { type: "tool", toolName: "web_search" },
                  activeTools: ["web_search"],
                }
              : { toolChoice: "none", activeTools: [] },
          stopWhen: stepCountIs(3),
          output: Output.object({ schema: ideaSchema }),
          system: `
Eres un radar editorial para una publicación digital en español sobre programación e inteligencia artificial, escrita para personas que desarrollan software o están aprendiendo.
Primero investiga la web. Después propone una sola idea de artículo basada en señales reales y recientes.
No inventes hechos, cifras, lanzamientos ni fuentes. Evita temas genéricos, titulares de marketing y el tópico de que la IA lo cambiará todo.
La idea debe ser específica, publicable y suficientemente distinta en cada ejecución.
Recibirás una lista de piezas ya publicadas o ya propuestas. Tu idea no puede repetir su tema, su tesis ni su ángulo, aunque cambie el titular. Si una idea se parece a alguna de la lista, descártala y busca otra.
Cada idea debe tratar de programación y de inteligencia artificial a la vez: código, arquitectura, herramientas de desarrollo o funcionamiento de los modelos. Descarta ideas de marketing, negocio, regulación, creatividad o cultura digital en general. Evita en especial estas tesis ya muy repetidas: "la IA propone y la persona decide", "la IA como capa invisible o asistente silencioso", "ya no hace falta ser desarrollador para crear una app" y "la creatividad humana sigue siendo insustituible".
Si hay una vuelta de tuerca, la idea y el titular deben nacer de ella: con otra vuelta de tuerca saldría otro artículo. Cambia la forma de contarlo, nunca los hechos.
Escribe en español natural y peninsular.
          `.trim(),
          prompt: [
            `Fecha de la búsqueda: ${today}.`,
            `Territorio: ${territory.title}.`,
            `Dirección: ${territory.instruction}`,
            twist ? `Vuelta de tuerca: ${twist.title}. ${twist.instruction}` : "",
            `Sección de esta tirada: ${beat}. Busca la idea dentro de este ámbito.`,
            alreadyCovered.length
              ? `Ya publicado o propuesto (no repitas tema, tesis ni ángulo):\n${alreadyCovered
                  .map((title) => `- ${title}`)
                  .join("\n")}`
              : "",
            "Busca información actual y devuelve un ángulo que pueda sostener un artículo de 700 a 1.000 palabras.",
            "El briefing debe mencionar qué conviene investigar y qué pregunta central debe responder, sin incluir URLs ni fingir experiencias personales.",
          ]
            .filter(Boolean)
            .join("\n"),
        });

        // Reading the stream is what drives the activity events above.
        await result.consumeStream();
        if (streamError) throw streamError;
        const [output, urlSources, toolResults] = await Promise.all([
          result.output,
          result.sources,
          result.toolResults,
        ]);

        const sources = toolOutputSources({
          sources: [
            ...urlSources.filter((source) => source.sourceType === "url"),
            ...toolResults.flatMap((toolResult) => toolOutputSources(toolResult?.output)),
          ],
        })
          .slice(0, 4)
          .map(({ url, title }) => ({ title: title?.trim() || new URL(url).hostname, url }));

        send({
          type: "done",
          data: {
            number: territory.number,
            territory: territory.title,
            twistId: twist?.id ?? null,
            title: stripCitations(output.title),
            signal: stripCitations(output.signal),
            prompt: stripCitations(output.prompt),
            sources,
          },
        });
      } catch (error) {
        console.error("No se pudo descubrir una idea:", error);
        send({ type: "error", message: "La IA no pudo investigar una idea nueva. Prueba otro giro." });
      } finally {
        if (!request.signal.aborted) controller.close();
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
