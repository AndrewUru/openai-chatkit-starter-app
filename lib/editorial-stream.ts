import { z } from "zod";
import type { AgentActivity } from "./agent-activity";

export const editorialStreamSchema = z.object({
  article_html: z
    .string()
    .describe("Artículo completo en HTML semántico, con un único elemento h1."),
  cover_prompt: z
    .string()
    .describe(
      "Escena de la portada: línea TEXTO EN PORTADA, línea BUSCAR FOTO y descripción."
    ),
});

export type EditorialStreamPackage = z.infer<typeof editorialStreamSchema>;

export type EditorialStreamEvent =
  | { type: "status"; phase: "researching" | "writing" }
  | { type: "activity"; activity: AgentActivity }
  | {
      type: "partial";
      data: Partial<EditorialStreamPackage>;
    }
  | {
      type: "done";
      data: EditorialStreamPackage;
    }
  | {
      type: "error";
      message: string;
    };
