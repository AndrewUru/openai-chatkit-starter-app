"use client";

import { type CSSProperties, type PointerEvent, useState } from "react";
import dynamic from "next/dynamic";
import {
  IDEA_TERRITORIES,
  IDEA_TWISTS,
  MAX_INGREDIENT_LENGTH,
} from "@/lib/idea-discovery";

const FutureWheelWebGL = dynamic(
  () => import("./FutureWheelWebGL").then((module) => module.FutureWheelWebGL),
  { ssr: false }
);

const WHEEL_SEGMENTS = IDEA_TERRITORIES.map(({ number, title }) => ({ number, title }));
const TWIST_TITLES = IDEA_TWISTS.map(({ title }) => title);
// Same order as the sector colors painted by FutureWheelWebGL.
const WHEEL_COLORS = ["#ff5c35", "#d7ff52", "#4468ff", "#f2a7c3", "#ffca3a", "#50c8a8"];
const TWIST_COLOR = "#f4f0e6";

type RingItem = { id: string; title: string; signal: string; badge: string; color: string };

const TERRITORY_ITEMS: RingItem[] = IDEA_TERRITORIES.map((territory, index) => ({
  id: territory.id,
  title: territory.title,
  signal: territory.signal,
  badge: territory.number,
  color: WHEEL_COLORS[index],
}));
const TWIST_ITEMS: RingItem[] = IDEA_TWISTS.map((twist) => ({
  id: twist.id,
  title: twist.title,
  signal: twist.signal,
  badge: "↻",
  color: TWIST_COLOR,
}));

type RingPickerProps = {
  id: string;
  label: string;
  hint: string;
  items: RingItem[];
  pinned: number | null;
  landed: number | null;
  disabled: boolean;
  onPin: (index: number) => void;
  onPreview: (index: number | null) => void;
};

function RingPicker({
  id,
  label,
  hint,
  items,
  pinned,
  landed,
  disabled,
  onPin,
  onPreview,
}: RingPickerProps) {
  // Touch has no hover: a tap would leave the preview lit after the finger is gone.
  const preview = (index: number | null) => (event: PointerEvent) => {
    if (event.pointerType === "mouse") onPreview(index);
  };
  return (
    <div role="group" aria-labelledby={id} className={`ring-picker ring-picker-${id}`}>
      <p id={id} className="ring-picker-label">
        {label}
        <span>{pinned === null ? hint : "Fijado"}</span>
      </p>
      <div className="ring-picker-list">
        {items.map((item, index) => (
          <button
            key={item.id}
            type="button"
            disabled={disabled}
            aria-pressed={pinned === index}
            aria-label={`${item.title}: ${item.signal}. ${
              pinned === index ? "Fijado, pulsa para soltarlo." : "Pulsa para fijarlo."
            }`}
            data-landed={landed === index}
            onClick={() => onPin(index)}
            onPointerEnter={preview(index)}
            onPointerLeave={preview(null)}
            className="ring-option"
            style={{ "--ring-color": item.color } as CSSProperties}
          >
            <span className="ring-option-badge" aria-hidden="true">
              {pinned === index ? "✓" : item.badge}
            </span>
            <span className="min-w-0">
              <span className="ring-option-title">{item.title}</span>
              <span className="ring-option-signal">{item.signal}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export type SpinStageProps = {
  rotation: number;
  innerRotation: number;
  spinning: boolean;
  discovering: boolean;
  landedTerritory: number | null;
  landedTwist: number | null;
  pinnedTerritory: number | null;
  pinnedTwist: number | null;
  onPinTerritory: (index: number) => void;
  onPinTwist: (index: number) => void;
  ingredient: string;
  onIngredientChange: (value: string) => void;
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
  pinnedTerritory,
  pinnedTwist,
  onPinTerritory,
  onPinTwist,
  ingredient,
  onIngredientChange,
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
  const [previewTerritory, setPreviewTerritory] = useState<number | null>(null);
  const [previewTwist, setPreviewTwist] = useState<number | null>(null);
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
          La ruleta cruza un tipo de pieza con una forma inesperada de contarla. La IA
          encuentra la historia, tú decides qué defiende{" "}
          {communityEnabled ? "y lo publicas con tu firma" : "y te lo llevas a tu blog"}.
        </p>
      </div>

      <div className="spin-table">
        <RingPicker
          id="pieza"
          label="Qué escribes"
          hint="Al azar"
          items={TERRITORY_ITEMS}
          pinned={pinnedTerritory}
          landed={landedTerritory}
          disabled={busy || locked}
          onPin={onPinTerritory}
          onPreview={setPreviewTerritory}
        />

        <div className="spin-wheel">
          <div className="wheel-pointer" aria-hidden="true" />
          <FutureWheelWebGL
            segments={WHEEL_SEGMENTS}
            rotation={rotation}
            innerSegments={TWIST_TITLES}
            innerRotation={innerRotation}
            spinning={spinning}
            highlight={spinning ? null : previewTerritory ?? pinnedTerritory ?? landedTerritory}
            innerHighlight={spinning ? null : previewTwist ?? pinnedTwist ?? landedTwist}
            onSelect={onPinTerritory}
            onSelectInner={onPinTwist}
            disabled={busy || locked}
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

        <RingPicker
          id="giro"
          label="Cómo lo cuentas"
          hint="Al azar"
          items={TWIST_ITEMS}
          pinned={pinnedTwist}
          landed={landedTwist}
          disabled={busy || locked}
          onPin={onPinTwist}
          onPreview={setPreviewTwist}
        />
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
            <form
              className="ingredient"
              onSubmit={(event) => {
                event.preventDefault();
                onSpin();
              }}
            >
              <label htmlFor="ingredient">Échale algo tuyo a la ruleta (opcional)</label>
              <div className="ingredient-field">
                <input
                  id="ingredient"
                  value={ingredient}
                  onChange={(event) => onIngredientChange(event.target.value)}
                  maxLength={MAX_INGREDIENT_LENGTH}
                  autoComplete="off"
                  placeholder="Tu oficio, una manía, un objeto, un problema…"
                />
                <button type="submit">{ideaTitle ? "Girar otra vez" : "Girar"}</button>
              </div>
            </form>
            <button type="button" onClick={onWriteOwn} className="spin-own">
              Ya tengo una idea, prefiero escribirla
            </button>
          </>
        )}
      </div>
    </div>
  );
}
