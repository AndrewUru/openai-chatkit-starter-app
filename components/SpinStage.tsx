"use client";

import dynamic from "next/dynamic";
import { IDEA_TERRITORIES, IDEA_TWISTS } from "@/lib/idea-discovery";

const FutureWheelWebGL = dynamic(
  () => import("./FutureWheelWebGL").then((module) => module.FutureWheelWebGL),
  { ssr: false }
);

const WHEEL_SEGMENTS = IDEA_TERRITORIES.map(({ number, title }) => ({ number, title }));
const TWIST_TITLES = IDEA_TWISTS.map(({ title }) => title);

export type SpinStageProps = {
  rotation: number;
  innerRotation: number;
  spinning: boolean;
  discovering: boolean;
  landedTerritory: number | null;
  landedTwist: number | null;
  onSpin: () => void;
  onWriteOwn: () => void;
  elapsedSeconds: number;
  error: string;
  /** Title of the idea already on the table, if any. */
  ideaTitle: string | null;
  onShowIdea: () => void;
  communityEnabled: boolean;
  /** An article is being written or is waiting for review: spinning would replace it. */
  locked: boolean;
  finished: "draft" | "published" | null;
  onContinue: () => void;
};

export function SpinStage({
  rotation,
  innerRotation,
  spinning,
  discovering,
  landedTerritory,
  landedTwist,
  onSpin,
  onWriteOwn,
  elapsedSeconds,
  error,
  ideaTitle,
  onShowIdea,
  communityEnabled,
  locked,
  finished,
  onContinue,
}: SpinStageProps) {
  const busy = spinning || discovering;
  const play =
    landedTerritory !== null && landedTwist !== null
      ? `${IDEA_TERRITORIES[landedTerritory].title} × ${IDEA_TWISTS[landedTwist].title}`
      : "";

  return (
    <div id="ruleta" className="spin-stage" data-active={busy}>
      <div className="wheel-ambient" aria-hidden="true">
        <span />
        <span />
      </div>
      <div className="press-rays" aria-hidden="true" />

      <div className="spin-intro">
        <h1 className="spin-title">
          Dale una <em>vuelta de tuerca.</em>
        </h1>
        <p>
          Gira la ruleta para descubrir un tema de programación e inteligencia artificial o
          propón el tuyo. La IA escribe el borrador; tú lo revisas{" "}
          {communityEnabled ? "y lo publicas con tu firma" : "y te lo llevas a tu blog"}.
        </p>
      </div>

      <div className="spin-wheel">
        <div className="wheel-pointer" aria-hidden="true" />
        <FutureWheelWebGL
          segments={WHEEL_SEGMENTS}
          rotation={rotation}
          innerSegments={TWIST_TITLES}
          innerRotation={innerRotation}
          spinning={spinning}
          highlight={spinning ? null : landedTerritory}
          innerHighlight={spinning ? null : landedTwist}
        />
        <button
          type="button"
          onClick={onSpin}
          disabled={busy || locked}
          data-spinning={spinning}
          className="wheel-nut"
          aria-label="Girar la ruleta y buscar una idea nueva"
        >
          <span>{spinning ? "Girando" : discovering ? "Buscando" : "Girar"}</span>
        </button>
      </div>

      <div className="spin-foot">
        {busy ? (
          <div className="spin-search" role="status">
            <p className="spin-search-play">{spinning ? "Girando la ruleta" : play}</p>
            <p>
              {spinning
                ? "El anillo de dentro para el último."
                : "Buscando en la web una historia que encaje con tu jugada."}
            </p>
            <div className="workflow-track" aria-hidden="true">
              <span />
            </div>
            {!spinning ? (
              <p className="spin-search-time" aria-hidden="true">
                {elapsedSeconds} s
                {elapsedSeconds >= 30 ? " · Algunas fuentes tardan más en responder" : ""}
              </p>
            ) : null}
          </div>
        ) : finished ? (
          <button type="button" onClick={onContinue} className="studio-create-button">
            <span>{finished === "published" ? "Crear otro artículo" : "Continuar con mi borrador"}</span>
            <span aria-hidden="true" className="text-xl">→</span>
          </button>
        ) : (
          <>
            {error ? (
              <p role="alert" className="spin-error">
                {error}
              </p>
            ) : null}
            {ideaTitle ? (
              <button type="button" onClick={onShowIdea} className="spin-idea-link">
                <span>{ideaTitle}</span>
                <span aria-hidden="true">↓</span>
              </button>
            ) : null}
            <div className="spin-actions">
              <button type="button" onClick={onSpin} className="spin-action is-primary">
                {ideaTitle ? "Girar otra vez" : "Girar la ruleta"}
              </button>
              <button type="button" onClick={onWriteOwn} className="spin-action">
                Proponer una publicación
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
