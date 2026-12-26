"use client";

import type { FormEvent, ReactNode, Ref } from "react";
import { findIdeaTwist, type DiscoveredIdea } from "@/lib/idea-discovery";

const QUICK_EXAMPLES = [
  { id: "tutorial", label: "Un tutorial", topic: "Cómo crear un servidor MCP en TypeScript que consulte una base de datos de solo lectura, paso a paso." },
  { id: "opinion", label: "Una reflexión", topic: "Qué partes del código deberíamos delegar en un agente de IA y cuáles conviene seguir escribiendo a mano." },
  { id: "project", label: "Un proyecto", topic: "Cómo construir un buscador semántico para la documentación de un proyecto con embeddings y PostgreSQL." },
] as const;

type PlayPanelProps = {
  panelRef: Ref<HTMLElement>;
  /** Null when the visitor skipped the wheel and writes their own idea. */
  idea: DiscoveredIdea | null;
  topic: string;
  onTopicChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onRespin: () => void;
  disabled: boolean;
  creating: boolean;
  finished: "draft" | "published" | null;
  onContinue: () => void;
  onExample: (example: { id: string; topic: string }) => void;
  draftSaved: boolean;
  onDeleteDraft: () => void;
  deleteDisabled: boolean;
  error: ReactNode;
};

export function PlayPanel({
  panelRef,
  idea,
  topic,
  onTopicChange,
  onSubmit,
  onRespin,
  disabled,
  creating,
  finished,
  onContinue,
  onExample,
  draftSaved,
  onDeleteDraft,
  deleteDisabled,
  error,
}: PlayPanelProps) {
  const twist = findIdeaTwist(idea?.twistId);

  const brief = (
    <div className="studio-textarea-wrap">
      <textarea
        id="editorial-idea"
        value={topic}
        onChange={(event) => onTopicChange(event.target.value)}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
        placeholder="Ej. Cómo probar un agente de IA antes de llevarlo a producción…"
        disabled={disabled}
        rows={idea ? 6 : 5}
        required
        className="studio-textarea"
        data-compact={Boolean(idea)}
      />
    </div>
  );

  return (
    <section ref={panelRef} id="jugada" tabIndex={-1} className="play-panel" aria-labelledby="play-title">
      <form onSubmit={onSubmit} className="play-grid">
        {idea ? (
          <div className="play-ticket">
            <p className="play-combo">
              {idea.territory}
              {twist ? <> × {twist.title}</> : null}
            </p>
            <h2 id="play-title">{idea.title}</h2>
            <p className="play-signal">{idea.signal}</p>
            {idea.sources.length ? (
              <div className="play-sources">
                <p>Páginas consultadas</p>
                <ul>
                  {idea.sources.map((source) => (
                    <li key={source.url}>
                      <a href={source.url} target="_blank" rel="noopener noreferrer">
                        {source.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <button type="button" onClick={onRespin} disabled={disabled} className="play-respin">
              No me convence, girar otra vez
            </button>
          </div>
        ) : (
          <div className="play-own">
            <h2 id="play-title">Propón tu publicación.</h2>
            <p>Una frase basta: un problema, una herramienta o una duda sobre programación e IA.</p>
            <label htmlFor="editorial-idea" className="sr-only">
              Tu idea
            </label>
            {brief}
            {!finished ? (
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Ideas para empezar">
                <span className="text-sm text-white/70">Prueba una idea:</span>
                {QUICK_EXAMPLES.map((example) => (
                  <button
                    key={example.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => onExample(example)}
                    className="editorial-option"
                  >
                    {example.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        )}

        <div className="play-side">
          {idea ? (
            <details className="play-details">
              <summary>Ver y editar el encargo</summary>
              <label htmlFor="editorial-idea" className="sr-only">
                Encargo para la IA
              </label>
              {brief}
            </details>
          ) : null}

          <div>
            {finished ? (
              <button key="continue" type="button" onClick={onContinue} className="studio-create-button">
                <span>{finished === "published" ? "Crear otro artículo" : "Continuar con mi borrador"}</span>
                <span aria-hidden="true" className="text-xl">→</span>
              </button>
            ) : (
              <button
                key="create"
                type="submit"
                disabled={disabled || !topic.trim()}
                className="studio-create-button"
              >
                <span>{creating ? "Creando…" : "Crear la publicación"}</span>
                <span aria-hidden="true" className="text-xl">→</span>
              </button>
            )}
            <p className="play-note">
              Sin registro. Nada se publica sin tu confirmación.
            </p>
            {draftSaved ? (
              <p className="play-note">
                Texto guardado en este navegador.{" "}
                <button type="button" onClick={onDeleteDraft} disabled={deleteDisabled} className="underline">
                  Borrar borrador
                </button>
              </p>
            ) : null}
            {error}
          </div>
        </div>
      </form>
    </section>
  );
}
