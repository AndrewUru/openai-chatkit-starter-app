"use client";

import { type FormEvent, type ReactNode, type Ref, useId, useState } from "react";
import { findIdeaTwist, type DiscoveredIdea } from "@/lib/idea-discovery";

export const MAX_ANSWER_LENGTH = 280;

type PlayPanelProps = {
  panelRef: Ref<HTMLElement>;
  /** Null when the visitor skipped the wheel and writes their own idea. */
  idea: DiscoveredIdea | null;
  topic: string;
  onTopicChange: (value: string) => void;
  answers: string[];
  onAnswer: (index: number, value: string) => void;
  /** Applied to the visitor's own idea; a wheel idea carries its own twist. */
  pinnedTwistTitle: string | null;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onRespin: () => void;
  disabled: boolean;
  creating: boolean;
  directionSummary: string;
  direction: ReactNode;
  error: ReactNode;
};

function Question({
  index,
  question,
  options,
  answer,
  disabled,
  onAnswer,
}: {
  index: number;
  question: string;
  options: string[];
  answer: string;
  disabled: boolean;
  onAnswer: (value: string) => void;
}) {
  const id = useId();
  return (
    <fieldset className="play-question" disabled={disabled}>
      <legend>{question}</legend>
      <div className="play-options">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={answer === option}
            onClick={() => onAnswer(answer === option ? "" : option)}
            className="play-option"
          >
            {option}
          </button>
        ))}
      </div>
      <label htmlFor={id} className="sr-only">
        Tu propia respuesta a la pregunta {index + 1}
      </label>
      <input
        id={id}
        value={options.includes(answer) ? "" : answer}
        onChange={(event) => onAnswer(event.target.value)}
        maxLength={MAX_ANSWER_LENGTH}
        autoComplete="off"
        placeholder="O respóndelo con tus palabras"
        className="play-answer"
      />
    </fieldset>
  );
}

export function PlayPanel({
  panelRef,
  idea,
  topic,
  onTopicChange,
  answers,
  onAnswer,
  pinnedTwistTitle,
  onSubmit,
  onRespin,
  disabled,
  creating,
  directionSummary,
  direction,
  error,
}: PlayPanelProps) {
  const [showDirection, setShowDirection] = useState(false);
  const twist = findIdeaTwist(idea?.twistId);
  const answered = answers.filter((answer) => answer.trim()).length;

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
        placeholder="¿Sobre qué quieres escribir?"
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
            <h2 id="play-title">Cuéntame tu idea.</h2>
            <p>
              Una frase basta.{" "}
              {pinnedTwistTitle
                ? `Se contará con la vuelta de tuerca que has fijado: ${pinnedTwistTitle}.`
                : "Si quieres darle una vuelta de tuerca, fíjala arriba en «Cómo lo cuentas»."}
            </p>
            <label htmlFor="editorial-idea" className="sr-only">
              Tu idea
            </label>
            {brief}
          </div>
        )}

        <div className="play-side">
          {idea?.questions.length ? (
            <>
              <div>
                <h3 className="play-side-title">Ahora te toca a ti</h3>
                <p className="play-side-text">
                  Con tus respuestas el artículo defenderá lo que tú piensas.
                </p>
              </div>
              {idea.questions.map((item, index) => (
                <Question
                  key={item.question}
                  index={index}
                  question={item.question}
                  options={item.options}
                  answer={answers[index] ?? ""}
                  disabled={disabled}
                  onAnswer={(value) => onAnswer(index, value)}
                />
              ))}
            </>
          ) : null}

          {idea ? (
            <details className="play-details">
              <summary>Ver y editar el encargo</summary>
              <label htmlFor="editorial-idea" className="sr-only">
                Encargo para la IA
              </label>
              {brief}
            </details>
          ) : null}

          <div className="play-direction">
            <button
              type="button"
              onClick={() => setShowDirection((current) => !current)}
              aria-expanded={showDirection}
              aria-controls="editorial-direction"
            >
              Formato y tono
              <span>{directionSummary}</span>
            </button>
            {showDirection ? (
              <div id="editorial-direction" className="mt-5 grid gap-5">
                {direction}
              </div>
            ) : null}
          </div>

          <div>
            <button type="submit" disabled={disabled || !topic.trim()} className="studio-create-button">
              <span>{creating ? "Creando…" : "Crear publicación"}</span>
              <span aria-hidden="true" className="text-xl">→</span>
            </button>
            <p className="play-note">
              {idea?.questions.length && !answered
                ? "Puedes crearla sin responder, pero la opinión la pondrá la IA."
                : "Verás el borrador antes de publicar nada."}
            </p>
            {error}
          </div>
        </div>
      </form>
    </section>
  );
}
