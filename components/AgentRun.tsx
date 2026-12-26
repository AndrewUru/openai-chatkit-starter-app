"use client";

import { type ReactNode, useEffect, useRef } from "react";
import {
  activityLabel,
  type AgentActivity,
  type AgentSource,
  condenseActivities,
  uniqueSources,
} from "@/lib/agent-activity";

export type AgentPhase = "researching" | "writing" | "finalizing";

const MAX_SOURCES = 5;

function sourceParts({ url }: AgentSource) {
  const { hostname, pathname } = new URL(url);
  return { host: hostname.replace(/^www\./, ""), path: pathname === "/" ? "" : pathname };
}

function StepIcon({ state }: { state: "pending" | "running" | "done" }) {
  return (
    <span className="agent-icon" data-state={state} aria-hidden="true">
      {state === "done" ? (
        <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="m2.5 6.4 2.3 2.3 4.7-5.2" />
        </svg>
      ) : null}
    </span>
  );
}

function ActivityItem({ activity }: { activity: AgentActivity }) {
  const sources = activity.sources ?? [];
  const running = activity.status === "running";
  return (
    <li className="agent-activity">
      <p className={running ? "agent-shimmer" : undefined}>
        {activityLabel(activity)}
        {activity.kind === "search" && sources.length ? (
          <span className="agent-count">
            {sources.length} {sources.length === 1 ? "resultado" : "resultados"}
          </span>
        ) : null}
      </p>
      {activity.queries?.map((query) => (
        <p key={query} className="agent-query">
          {query}
        </p>
      ))}
      {sources.length ? (
        <ul className="agent-sources">
          {sources.slice(0, MAX_SOURCES).map((source) => {
            const { host, path } = sourceParts(source);
            return (
              <li key={source.url}>
                <a href={source.url} target="_blank" rel="noopener noreferrer" title={source.title ?? source.url}>
                  <span className="agent-source-mark" aria-hidden="true">{host[0]}</span>
                  <span className="agent-source-host">{host}</span>
                  <span className="agent-source-path">{path}</span>
                </a>
              </li>
            );
          })}
          {sources.length > MAX_SOURCES ? (
            <li className="agent-more">y {sources.length - MAX_SOURCES} más</li>
          ) : null}
        </ul>
      ) : null}
    </li>
  );
}

function Stage({
  title,
  state,
  children,
}: {
  title: string;
  state: "pending" | "running" | "done";
  children?: ReactNode;
}) {
  return (
    <li className="agent-stage" data-state={state} aria-current={state === "running" ? "step" : undefined}>
      <StepIcon state={state} />
      <div className="min-w-0">
        <p className="agent-stage-title">
          {title}
          <span className="sr-only">
            {state === "running" ? " · En curso" : state === "done" ? " · Listo" : " · Pendiente"}
          </span>
        </p>
        {children}
      </div>
    </li>
  );
}

/** Section titles already present in the streamed draft. */
function draftSections(html: string): string[] {
  return Array.from(html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi), (match) =>
    match[1].replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim()
  ).filter(Boolean);
}

/** Full trace of an article run: research, writing and final format. */
export function AgentTrace({
  phase,
  activities,
  draftHtml,
  coverReady,
}: {
  phase: AgentPhase;
  activities: AgentActivity[];
  draftHtml: string;
  coverReady: boolean;
}) {
  const traceRef = useRef<HTMLOListElement>(null);
  const sections = draftSections(draftHtml);
  const step = phase === "researching" ? 0 : phase === "writing" ? 1 : 2;
  const stateOf = (index: number) => (index < step ? "done" : index === step ? "running" : "pending");

  useEffect(() => {
    const trace = traceRef.current;
    if (trace) trace.scrollTop = trace.scrollHeight;
  }, [activities, sections.length, phase]);

  return (
    <ol ref={traceRef} className="agent-trace" aria-label="Actividad del agente" tabIndex={0}>
      <Stage title="Investigar" state={stateOf(0)}>
        {activities.length ? (
          <ul className="agent-activities">
            {condenseActivities(activities).map((activity) => (
              <ActivityItem key={activity.id} activity={activity} />
            ))}
          </ul>
        ) : (
          <p className="agent-stage-note">Leyendo el encargo y decidiendo qué buscar.</p>
        )}
      </Stage>
      <Stage title="Redactar" state={stateOf(1)}>
        {sections.length ? (
          <ul className="agent-sections">
            {sections.map((section, index) => (
              <li key={`${index}-${section}`}>{section}</li>
            ))}
          </ul>
        ) : null}
        {coverReady ? <p className="agent-stage-note">Escena de la portada definida.</p> : null}
      </Stage>
      <Stage title="Preparar el borrador" state={stateOf(2)} />
    </ol>
  );
}

/** One-card version, shown under the wheel while an idea is being researched. */
export function AgentPulse({
  activities,
  elapsedSeconds,
  title,
}: {
  activities: AgentActivity[];
  elapsedSeconds: number;
  title: string;
}) {
  const current = activities.at(-1);
  const query = activities.findLast((activity) => activity.queries?.length)?.queries?.[0];
  const hosts = [...new Set(uniqueSources(activities).map((source) => sourceParts(source).host))];
  return (
    <div className="agent-pulse">
      <div className="agent-pulse-head">
        <StepIcon state="running" />
        <p role="status" className="agent-shimmer">
          {current?.status === "running"
            ? activityLabel(current)
            : current
            ? "Dando forma a la idea"
            : "Decidiendo qué buscar"}
        </p>
        <span className="agent-time" aria-hidden="true">{elapsedSeconds} s</span>
      </div>
      <p className={query ? "agent-query" : "agent-pulse-title"}>{query ?? title}</p>
      {hosts.length ? (
        <ul className="agent-hosts" aria-label="Webs encontradas">
          {hosts.slice(0, 4).map((host) => (
            <li key={host}>
              <span className="agent-source-mark" aria-hidden="true">{host[0]}</span>
              {host}
            </li>
          ))}
          {hosts.length > 4 ? <li className="agent-more">+{hosts.length - 4}</li> : null}
        </ul>
      ) : null}
    </div>
  );
}
