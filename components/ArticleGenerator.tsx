"use client";

import {
  FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { EditableStory } from "./EditableStory";
import { PublishCeremony, type CeremonyVariant } from "./PublishCeremony";
import { PlayPanel } from "./PlayPanel";
import { SpinStage } from "./SpinStage";
import { INNER_SPIN_MS } from "@/lib/wheel-motion";
import type {
  CoverAsset,
  CreativeWorkflowResponse,
} from "@/lib/creative-assets";
import type {
  EditorialStreamEvent,
  EditorialStreamPackage,
} from "@/lib/editorial-stream";
import {
  findIdeaTwist,
  IDEA_TERRITORIES,
  IDEA_TWISTS,
  type DiscoveredIdea,
} from "@/lib/idea-discovery";
import { captureFunnel } from "@/lib/funnel-client";
import type { FunnelEvent } from "@/lib/funnel-events";

type WorkflowState = "idle" | "loading" | "success" | "error";
type PublishState = "idle" | "publishing" | "published" | "error";

type PublishResponse = {
  post?: { link?: string; status?: string };
  error?: string;
  message?: string;
};

type EditorialOption = {
  id: string;
  label: string;
  instruction: string;
};

const CONTENT_TYPES: EditorialOption[] = [
  {
    id: "articulo",
    label: "Artículo",
    instruction: "un artículo editorial con una estructura natural",
  },
  {
    id: "tutorial",
    label: "Tutorial",
    instruction: "un tutorial práctico, ordenado y accionable",
  },
  {
    id: "caso-real",
    label: "Caso real",
    instruction: "un caso real centrado en contexto, decisiones y aprendizajes",
  },
  {
    id: "opinion",
    label: "Opinión",
    instruction: "una pieza de opinión argumentada y honesta",
  },
  {
    id: "guia",
    label: "Guía",
    instruction: "una guía útil y fácil de consultar",
  },
];

const EDITORIAL_FOCUSES: EditorialOption[] = [
  {
    id: "divulgativo",
    label: "Claro y divulgativo",
    instruction: "claro, divulgativo y sin jerga innecesaria",
  },
  {
    id: "tecnico",
    label: "Técnico",
    instruction: "técnico, preciso y dirigido a una audiencia con experiencia",
  },
  {
    id: "personal",
    label: "Personal",
    instruction: "personal y cercano, sin inventar vivencias que no aparezcan en la idea",
  },
  {
    id: "seo",
    label: "SEO",
    instruction: "orientado a búsqueda, con intención clara y lenguaje natural",
  },
];

// Funnel events carry no article text or author name; editor sessions stay out of the numbers.
let isEditorSession: boolean | null = null;
function trackStep(name: FunnelEvent, properties?: Record<string, string>) {
  if (isEditorSession === false) captureFunnel(name, properties);
}

const PUBLIC_KEY =
  process.env.NEXT_PUBLIC_PUBLIC_EXPERIMENT_KEY ?? "demo2025";

// Ideas the wheel already offered in this browser, sent back so it moves on.
const SEEN_IDEAS_KEY = "esw:seen-ideas";
const MAX_SEEN_IDEAS = 15;

function readSeenIdeas(): string[] {
  try {
    const stored = JSON.parse(window.localStorage.getItem(SEEN_IDEAS_KEY) ?? "[]");
    return Array.isArray(stored)
      ? stored.filter((title): title is string => typeof title === "string").slice(0, MAX_SEEN_IDEAS)
      : [];
  } catch {
    return [];
  }
}

function rememberSeenIdea(title: string) {
  try {
    const seen = [title, ...readSeenIdeas().filter((item) => item !== title)];
    window.localStorage.setItem(SEEN_IDEAS_KEY, JSON.stringify(seen.slice(0, MAX_SEEN_IDEAS)));
  } catch {
    // Storage can be unavailable (private mode); the server still avoids published posts.
  }
}

function countWords(html: string): number {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&[^;]+;/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

const DRAFT_KEY = "esw:editorial-draft:v1";

export function ArticleGenerator() {
  const [topic, setTopic] = useState("");
  const [selectedContentTypeId, setSelectedContentTypeId] =
    useState<string | null>(null);
  const [selectedFocusId, setSelectedFocusId] = useState<string | null>(null);
  const [selectedSurprise, setSelectedSurprise] =
    useState<DiscoveredIdea | null>(null);
  const [ideaElapsedSeconds, setIdeaElapsedSeconds] = useState(0);
  const [generationPhase, setGenerationPhase] = useState<"researching" | "writing" | "finalizing">("researching");
  const [ideaError, setIdeaError] = useState("");
  const [isDiscoveringIdea, setIsDiscoveringIdea] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const [wheelRotation, setWheelRotation] = useState(-30);
  const [innerRotation, setInnerRotation] = useState(-30);
  // A pinned ring always lands where the visitor left it; an unpinned one is random.
  const [pinnedTerritory, setPinnedTerritory] = useState<number | null>(null);
  const [pinnedTwist, setPinnedTwist] = useState<number | null>(null);
  const [landedTwist, setLandedTwist] = useState<number | null>(null);
  const [ingredient, setIngredient] = useState("");
  const [answers, setAnswers] = useState<string[]>([]);
  const [isWritingOwn, setIsWritingOwn] = useState(false);
  const [landedTerritory, setLandedTerritory] = useState<number | null>(null);
  const [state, setState] = useState<WorkflowState>("idle");
  const [error, setError] = useState("");
  const [article, setArticle] = useState("");
  const [liveArticleHtml, setLiveArticleHtml] = useState("");
  const [liveCoverDirection, setLiveCoverDirection] = useState("");
  const [cover, setCover] = useState<CoverAsset | null>(null);
  const [coverPrompt, setCoverPrompt] = useState("");
  const [isRefreshingCover, setIsRefreshingCover] = useState(false);
  const [coverElapsedSeconds, setCoverElapsedSeconds] = useState(0);
  const [coverError, setCoverError] = useState("");
  const [resultMessage, setResultMessage] = useState("");
  const [publishedLink, setPublishedLink] = useState<string | null>(null);
  const [publishState, setPublishState] = useState<PublishState>("idle");
  const [publishMessage, setPublishMessage] = useState("");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [publishTarget, setPublishTarget] = useState<"draft" | "publish" | null>(null);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");
  const [isPublishPanelVisible, setIsPublishPanelVisible] = useState(false);
  const [ceremonyVariant, setCeremonyVariant] = useState<CeremonyVariant | null>(null);
  // Set on the client: the page is prerendered, so a render-time date would be the build date.
  const [editionDate, setEditionDate] = useState("");
  // Only the editor (server-side secret, httpOnly cookie) can publish; visitors copy or download.
  const [isEditor, setIsEditor] = useState(false);
  const [showEditorLogin, setShowEditorLogin] = useState(false);
  const [editorSecret, setEditorSecret] = useState("");
  const [editorLoginState, setEditorLoginState] = useState<"idle" | "checking" | "error">("idle");
  const [editorLoginMessage, setEditorLoginMessage] = useState("");
  // Visitor publishing: automatic review on the server, no manual approval.
  const [communityEnabled, setCommunityEnabled] = useState(false);
  const [communityAuthor, setCommunityAuthor] = useState("");
  const [communityAccepted, setCommunityAccepted] = useState(false);
  const [communityState, setCommunityState] = useState<"idle" | "reviewing" | "rejected" | "error">("idle");
  const [communityReasons, setCommunityReasons] = useState<string[]>([]);
  const [draftReady, setDraftReady] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const [ideaSource, setIdeaSource] = useState<"manual" | "example" | "wheel">("manual");
  const viewTrackedRef = useRef(false);
  const resultRef = useRef<HTMLElement>(null);
  // Set when the panel reopens from a saved draft: loading the page must not scroll it.
  const skipPanelScrollRef = useRef(false);
  const playRef = useRef<HTMLElement>(null);
  const generationRef = useRef<HTMLElement>(null);
  const articleRef = useRef<HTMLDivElement>(null);
  const livePageRef = useRef<HTMLDivElement>(null);
  const followLiveDraftRef = useRef(true);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const publishPanelRef = useRef<HTMLElement>(null);
  const readingProgressRef = useRef<HTMLSpanElement>(null);
  const workflowAbortRef = useRef<AbortController | null>(null);
  const ideaAbortRef = useRef<AbortController | null>(null);
  const coverVariantRef = useRef(0);

  const selectedContentType =
    CONTENT_TYPES.find((option) => option.id === selectedContentTypeId) ?? null;
  const selectedFocus =
    EDITORIAL_FOCUSES.find((option) => option.id === selectedFocusId) ?? null;

  const cancelActiveWorkflow = useCallback(() => {
    workflowAbortRef.current?.abort();
    workflowAbortRef.current = null;
    setIsRefreshingCover(false);
  }, []);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(DRAFT_KEY) ?? "null");
      if (saved && typeof saved.topic === "string" && typeof saved.article === "string" &&
          typeof saved.coverPrompt === "string") {
        setTopic(saved.topic);
        if (saved.topic) {
          skipPanelScrollRef.current = true;
          setIsWritingOwn(true);
        }
        setArticle(saved.article);
        setCoverPrompt(saved.coverPrompt);
        if (saved.article) {
          setState("success");
          setResultMessage("Hemos recuperado el borrador guardado en este navegador.");
        }
        setDraftSaved(Boolean(saved.topic || saved.article));
      }
    } catch { /* Storage may be unavailable. */ }
    setDraftReady(true);
  }, []);

  useEffect(() => {
    if (!draftReady) return;
    try {
      if (publishState === "published" || (!topic && !article)) {
        window.localStorage.removeItem(DRAFT_KEY);
        setDraftSaved(false);
      } else {
        // Text only: no image payload, credentials, author name or acceptance.
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ topic, article, coverPrompt }));
        setDraftSaved(true);
      }
    } catch { setDraftSaved(false); }
  }, [draftReady, topic, article, coverPrompt, publishState]);

  useEffect(
    () => () => {
      workflowAbortRef.current?.abort();
      ideaAbortRef.current?.abort();
    },
    []
  );

  useEffect(() => {
    if (state === "loading") {
      const startedAt = Date.now();
      setElapsedSeconds(0);
      followLiveDraftRef.current = true;
      // The generation theater is a full-screen overlay: lock the page behind it.
      const root = document.documentElement;
      const previousOverflow = root.style.overflow;
      root.style.overflow = "hidden";
      generationRef.current?.focus({ preventScroll: true });
      const interval = window.setInterval(() => {
        setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
      }, 1000);
      return () => {
        root.style.overflow = previousOverflow;
        window.clearInterval(interval);
      };
    }

    if (state === "success") {
      const scrollTimer = window.setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 180);
      return () => window.clearTimeout(scrollTimer);
    }

    setElapsedSeconds(0);
    if (state === "error") {
      errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    return undefined;
  }, [state]);

  // Keep the live draft pinned to the newest text unless the reader scrolled up.
  useEffect(() => {
    const page = livePageRef.current;
    if (page && followLiveDraftRef.current) {
      page.scrollTop = page.scrollHeight;
    }
  }, [liveArticleHtml]);

  useEffect(() => {
    setEditionDate(
      new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })
    );
  }, []);

  useEffect(() => {
    if (!confirmPublish) return undefined;
    const timer = window.setTimeout(() => setConfirmPublish(false), 5000);
    return () => window.clearTimeout(timer);
  }, [confirmPublish]);

  useEffect(() => {
    if (copyState === "idle") return undefined;
    const timer = window.setTimeout(() => setCopyState("idle"), 2200);
    return () => window.clearTimeout(timer);
  }, [copyState]);

  useEffect(() => {
    const panel = publishPanelRef.current;
    if (state !== "success" || !panel) {
      setIsPublishPanelVisible(false);
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) =>
      setIsPublishPanelVisible(entry.isIntersecting)
    );
    observer.observe(panel);
    return () => observer.disconnect();
  }, [state]);

  useEffect(() => {
    const story = articleRef.current;
    const bar = readingProgressRef.current;
    if (state !== "success" || !story || !bar) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const bounds = story.getBoundingClientRect();
      const travel = bounds.height - window.innerHeight * 0.6;
      const progress =
        travel > 0
          ? (window.innerHeight * 0.4 - bounds.top) / travel
          : bounds.top < window.innerHeight * 0.4
          ? 1
          : 0;
      bar.style.transform = `scaleX(${Math.min(1, Math.max(0, progress))})`;
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [state, article]);

  useEffect(() => {
    const container = resultRef.current;
    if (state !== "success" || !container) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px" }
    );
    container.querySelectorAll(".reveal").forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [state]);

  useEffect(() => {
    if (!isRefreshingCover) {
      setCoverElapsedSeconds(0);
      return undefined;
    }

    const startedAt = Date.now();
    setCoverElapsedSeconds(0);
    const interval = window.setInterval(() => {
      setCoverElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isRefreshingCover]);

  useEffect(() => {
    if (!isDiscoveringIdea) return;
    const startedAt = Date.now();
    setIdeaElapsedSeconds(0);
    const timer = window.setInterval(() => {
      setIdeaElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isDiscoveringIdea]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/session", { signal: controller.signal, cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { isEditor?: boolean; communityPublishing?: boolean } | null) => {
        if (!data) return;
        isEditorSession = Boolean(data.isEditor);
        setIsEditor(Boolean(data?.isEditor));
        setCommunityEnabled(Boolean(data?.communityPublishing));
        if (!viewTrackedRef.current) {
          viewTrackedRef.current = true;
          trackStep("studio_view", { community: data.communityPublishing ? "available" : "unavailable" });
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  const showPlayPanel = useCallback(() => {
    playRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    playRef.current?.focus({ preventScroll: true });
  }, []);

  // The panel mounts with the idea (or with the visitor's own one): bring it into view.
  useEffect(() => {
    if (!selectedSurprise && !isWritingOwn) return;
    if (skipPanelScrollRef.current) {
      skipPanelScrollRef.current = false;
      return;
    }
    showPlayPanel();
  }, [selectedSurprise, isWritingOwn, showPlayPanel]);

  const writeOwnIdea = useCallback(() => {
    if (selectedSurprise) {
      setSelectedSurprise(null);
      setTopic("");
      setAnswers([]);
      setIdeaSource("manual");
    }
    setState((current) => (current === "error" ? "idle" : current));
    setError("");
    setIsWritingOwn(true);
    showPlayPanel();
  }, [selectedSurprise, showPlayPanel]);

  const spinWheel = useCallback(async () => {
    // A finished draft is never thrown away by a stray spin.
    if (isSpinning || isDiscoveringIdea || state === "loading" || state === "success") return;

    cancelActiveWorkflow();
    ideaAbortRef.current?.abort();

    const ideaController = new AbortController();
    ideaAbortRef.current = ideaController;
    const index =
      pinnedTerritory ?? Math.floor(Math.random() * IDEA_TERRITORIES.length);
    const territory = IDEA_TERRITORIES[index];
    const twistIndex = pinnedTwist ?? Math.floor(Math.random() * IDEA_TWISTS.length);
    const twist = IDEA_TWISTS[twistIndex];
    const currentPosition = ((wheelRotation % 360) + 360) % 360;
    const targetPosition = (330 - index * 60 + 360) % 360;
    const landingDistance = (targetPosition - currentPosition + 360) % 360;

    setIdeaElapsedSeconds(0);
    setIsSpinning(true);
    setIsDiscoveringIdea(true);
    setLandedTerritory(null);
    setLandedTwist(null);
    setSelectedSurprise(null);
    setIsWritingOwn(false);
    setAnswers([]);
    setIdeaError("");
    setState("idle");
    setError("");
    setWheelRotation((current) => current + 4 * 360 + landingDistance);
    // The inner ring turns the other way.
    setInnerRotation((current) => {
      const target = 330 - twistIndex * 60;
      const backwards = (((current - target) % 360) + 360) % 360;
      return current - 4 * 360 - backwards;
    });
    trackStep("idea_started", { territory: territory.id, twist: twist.id });

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const animationDuration = prefersReducedMotion ? 50 : INNER_SPIN_MS + 50;
    window.setTimeout(() => {
      setIsSpinning(false);
      setLandedTerritory(index);
      setLandedTwist(twistIndex);
    }, animationDuration);

    try {
      const [response] = await Promise.all([
        fetch(`/api/idea?key=${encodeURIComponent(PUBLIC_KEY)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: ideaController.signal,
          body: JSON.stringify({
            territory: territory.id,
            twist: twist.id,
            ingredient: ingredient.trim() || undefined,
            avoid: readSeenIdeas(),
          }),
        }),
        new Promise((resolve) => window.setTimeout(resolve, animationDuration)),
      ]);

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(detail || "No se pudo descubrir una idea nueva.");
      }

      const idea = (await response.json()) as DiscoveredIdea;
      rememberSeenIdea(idea.title);
      trackStep("idea_generated", { territory: territory.id, twist: twist.id });
      setSelectedSurprise(idea);
      setTopic(idea.prompt);
      setIdeaSource("wheel");
    } catch (ideaRequestError) {
      if (
        ideaRequestError instanceof DOMException &&
        ideaRequestError.name === "AbortError"
      ) {
        return;
      }
      trackStep("idea_failed");
      setIdeaError(
        ideaRequestError instanceof Error
          ? ideaRequestError.message
          : "No se pudo descubrir una idea nueva. Prueba otro giro."
      );
    } finally {
      if (ideaAbortRef.current === ideaController) {
        ideaAbortRef.current = null;
        setIsDiscoveringIdea(false);
      }
    }
  }, [
    cancelActiveWorkflow,
    ingredient,
    isDiscoveringIdea,
    isSpinning,
    pinnedTerritory,
    pinnedTwist,
    state,
    wheelRotation,
  ]);

  const handleSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (state === "loading" || state === "success" || isDiscoveringIdea) return;

      const humanContribution = topic.trim();
      if (!humanContribution) {
        setError("Cuéntanos una idea, un tema, una experiencia o una pregunta.");
        setState("error");
        return;
      }
      trackStep("article_started", { source: ideaSource });

      const twist = selectedSurprise
        ? findIdeaTwist(selectedSurprise.twistId)
        : pinnedTwist === null
        ? undefined
        : IDEA_TWISTS[pinnedTwist];
      const answeredQuestions = (selectedSurprise?.questions ?? []).flatMap(
        ({ question }, index) => {
          const answer = answers[index]?.trim();
          return answer ? [`Pregunta: ${question} Respuesta: ${JSON.stringify(answer)}.`] : [];
        }
      );

      const creativeBrief = [
        `Idea aportada por la persona: ${humanContribution}`,
        selectedSurprise ? `Titular de partida: «${selectedSurprise.title}».` : "",
        twist ? `Vuelta de tuerca (${twist.title}): ${twist.instruction}` : "",
        answeredQuestions.length
          ? `Respuestas de la persona, que son la tesis de la pieza: ${answeredQuestions.join(" ")}`
          : "",
        selectedSurprise?.sources.length &&
        humanContribution === selectedSurprise.prompt.trim()
          ? `Fuentes iniciales descubiertas por la ruleta: ${selectedSurprise.sources
              .map((source) => source.url)
              .join(", ")}.`
          : "Investiga en la web fuentes fiables y recientes antes de redactar cuando el tema incluya afirmaciones verificables.",
        selectedContentType
          ? `Tipo de contenido solicitado: ${selectedContentType.instruction}.`
          : "Elige el tipo de contenido que mejor sirva a la idea.",
        selectedFocus
          ? `Enfoque editorial solicitado: ${selectedFocus.instruction}.`
          : "Elige el enfoque y el tono que mejor sirvan a la idea y a una lectura web.",
        "Convierte la idea en una publicación completa, autónoma y lista para revisar antes de enviarla a WordPress.",
        "Respeta la información proporcionada. No inventes experiencias personales, citas, cifras, resultados ni fuentes.",
        "Incluye enlaces a las fuentes consultadas cuando aporten hechos, datos o contexto reciente.",
      ]
        .filter(Boolean)
        .join(" ");
      const visualBrief = [
        `Publicación editorial sobre: ${humanContribution}`,
        selectedContentType?.label || "Formato decidido por la IA",
        selectedFocus?.label || "Enfoque decidido por la IA",
        "Portada tipo thumbnail para YouTube y redes sociales, con titular breve integrado y estética techy desenfadada",
      ].join(" · ");

      workflowAbortRef.current?.abort();
      const workflowController = new AbortController();
      workflowAbortRef.current = workflowController;

      setGenerationPhase("researching");
      setState("loading");
      setError("");
      setArticle("");
      setLiveArticleHtml("");
      setLiveCoverDirection("");
      setCover(null);
      coverVariantRef.current = 0;
      setIsRefreshingCover(false);
      setCoverPrompt(visualBrief);
      setCoverError("");
      setResultMessage("");
      setPublishedLink(null);
      setPublishState("idle");
      setPublishTarget(null);
      setConfirmPublish(false);
      setPublishMessage("");
      setCommunityAccepted(false);
      setCommunityState("idle");
      setCommunityReasons([]);

      try {
        const response = await fetch(
          `/api/article-stream?key=${encodeURIComponent(PUBLIC_KEY)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: workflowController.signal,
            body: JSON.stringify({
              input_as_text: creativeBrief,
              cover_prompt: visualBrief,
            }),
          }
        );

        if (!response.ok) {
          const detail = await response.text().catch(() => "");
          throw new Error(detail || `Error ${response.status} al crear la pieza.`);
        }

        if (!response.body) {
          throw new Error("La respuesta no incluyó un flujo de contenido.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let completePackage: EditorialStreamPackage | null = null;

        const processLine = (line: string) => {
          if (!line.trim()) return;
          const event = JSON.parse(line) as EditorialStreamEvent;
          if (event.type === "error") {
            throw new Error(event.message);
          }
          if (event.type === "status") {
            setGenerationPhase(event.phase);
            return;
          }
          if (event.data.article_html) {
            setGenerationPhase("writing");
            setLiveArticleHtml(event.data.article_html);
          }
          if (event.data.cover_prompt) {
            setLiveCoverDirection(event.data.cover_prompt);
          }
          if (event.type === "done") {
            completePackage = event.data;
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          buffer += decoder.decode(value, { stream: !done });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          lines.forEach(processLine);
          if (done) break;
        }
        processLine(buffer);

        const streamedPackage = completePackage as EditorialStreamPackage | null;
        if (!streamedPackage?.article_html?.trim()) {
          throw new Error("La IA no completó el contenido de la publicación.");
        }

        const generatedCoverPrompt =
          streamedPackage.cover_prompt?.trim() || visualBrief;
        setGenerationPhase("finalizing");
        const finalizeResponse = await fetch(
          `/api/workflow?key=${encodeURIComponent(PUBLIC_KEY)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: workflowController.signal,
            body: JSON.stringify({
              action: "finalize",
              input_as_text: streamedPackage.article_html,
              cover_prompt: generatedCoverPrompt,
            }),
          }
        );
        if (!finalizeResponse.ok) {
          const detail = await finalizeResponse.text().catch(() => "");
          throw new Error(detail || "No se pudo preparar la publicación final.");
        }
        const finalized =
          (await finalizeResponse.json()) as CreativeWorkflowResponse;
        const generated = finalized.article?.trim();
        if (!generated) {
          throw new Error("La respuesta no incluyó contenido para la publicación.");
        }

        setArticle(generated);
        setCover(null);
        setCoverPrompt(generatedCoverPrompt);
        setResultMessage(
          finalized.message ||
            "El artículo está listo. La portada se está preparando por separado."
        );
        setState("success");
        trackStep("article_generated", {
          twist: twist?.id ?? "none",
          answers: String(answeredQuestions.length),
        });

        if (!isEditor) {
          setResultMessage("Tu borrador está listo. Puedes revisarlo, añadir una portada si quieres y publicarlo si está disponible.");
          return;
        }
        setIsRefreshingCover(true);
        try {
          const coverResponse = await fetch(
            `/api/workflow?key=${encodeURIComponent(PUBLIC_KEY)}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              signal: workflowController.signal,
              body: JSON.stringify({
                action: "cover",
                cover_source: "auto",
                cover_variant: 0,
                input_as_text: generatedCoverPrompt,
                cover_prompt: generatedCoverPrompt,
              }),
            }
          );

          if (!coverResponse.ok) {
            const detail = await coverResponse.text().catch(() => "");
            throw new Error(detail || "No se pudo preparar la portada.");
          }

          const coverData =
            (await coverResponse.json()) as CreativeWorkflowResponse;
          if (!coverData.cover) {
            throw new Error("La respuesta no incluyó una portada.");
          }
          setCover(coverData.cover);
          setResultMessage(
            coverData.message ||
              "La pieza está lista para que tomes la decisión final."
          );
        } catch (coverRequestError) {
          if (
            coverRequestError instanceof DOMException &&
            coverRequestError.name === "AbortError"
          ) {
            return;
          }
          setCoverError(
            coverRequestError instanceof Error
              ? coverRequestError.message
              : "No se pudo preparar la portada."
          );
        } finally {
          if (workflowAbortRef.current === workflowController) {
            setIsRefreshingCover(false);
          }
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        trackStep("article_failed");
        setError(
          err instanceof Error
            ? err.message
            : "Ocurrió un error inesperado durante la creación."
        );
        setState("error");
      } finally {
        if (workflowAbortRef.current === workflowController) {
          workflowAbortRef.current = null;
        }
      }
    },
    [
      answers,
      ideaSource,
      isDiscoveringIdea,
      isEditor,
      pinnedTwist,
      selectedContentType,
      selectedFocus,
      selectedSurprise,
      state,
      topic,
    ]
  );

  const refreshCover = useCallback(
    async (source: "generated" | "unsplash") => {
      if (!coverPrompt || isRefreshingCover) return;
      if (publishState === "published" || publishState === "publishing" || communityState === "reviewing") return;
      trackStep("cover_requested", { source });
      const coverVariant =
        source === "generated"
          ? coverVariantRef.current + 1
          : coverVariantRef.current;
      if (source === "generated") {
        coverVariantRef.current = coverVariant;
      }
      workflowAbortRef.current?.abort();
      const coverController = new AbortController();
      workflowAbortRef.current = coverController;
      setIsRefreshingCover(true);
      setCoverError("");

      try {
        const response = await fetch(
          `/api/workflow?key=${encodeURIComponent(PUBLIC_KEY)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: coverController.signal,
            body: JSON.stringify({
              action: "cover",
              cover_source: source,
              cover_variant: coverVariant,
              input_as_text: coverPrompt,
              cover_prompt: coverPrompt,
            }),
          }
        );
        if (!response.ok) {
          const detail = await response.text().catch(() => "");
          throw new Error(
            detail ||
              (source === "unsplash"
                ? "No se encontró una fotografía adecuada."
                : "No se pudo generar otra portada.")
          );
        }
        const data = (await response.json()) as CreativeWorkflowResponse;
        if (!data.cover || data.cover.source === "none") {
          throw new Error("La respuesta no incluyó una portada utilizable.");
        }
        setCover(data.cover);
        trackStep("cover_generated", { source });
        setPublishState("idle");
        setPublishedLink(null);
        setPublishMessage("");
      } catch (coverRequestError) {
        if (
          coverRequestError instanceof DOMException &&
          coverRequestError.name === "AbortError"
        ) {
          return;
        }
        trackStep("cover_failed", { source });
        setCoverError(
          coverRequestError instanceof Error
            ? coverRequestError.message
            : "No se pudo cambiar la portada."
        );
      } finally {
        if (workflowAbortRef.current === coverController) {
          setIsRefreshingCover(false);
          workflowAbortRef.current = null;
        }
      }
    },
    [coverPrompt, isRefreshingCover, publishState, communityState]
  );

  const publishPiece = useCallback(
    async (status: "draft" | "publish") => {
      if (!article || isRefreshingCover || publishState === "publishing") return;
      setConfirmPublish(false);
      setPublishTarget(status);
      setPublishState("publishing");
      setPublishMessage("");
      setCeremonyVariant(status);

      try {
        const response = await fetch(
          `/api/publish?key=${encodeURIComponent(PUBLIC_KEY)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ content: article, cover, status }),
          }
        );
        const data = (await response.json().catch(() => ({}))) as PublishResponse;
        if (response.status === 401) {
          setIsEditor(false);
          setShowEditorLogin(true);
        }
        if (!response.ok) {
          throw new Error(
            data.message || data.error || "WordPress no pudo guardar la pieza."
          );
        }

        setPublishedLink(data.post?.link ?? null);
        setPublishState("published");
        setPublishMessage(
          status === "draft"
            ? "Borrador guardado en WordPress."
            : "La pieza ya está publicada en WordPress."
        );
      } catch (publishError) {
        setCeremonyVariant(null);
        setPublishState("error");
        setPublishMessage(
          publishError instanceof Error
            ? publishError.message
            : "No se pudo completar la publicación."
        );
      }
    },
    [article, cover, isRefreshingCover, publishState]
  );

  const cancelGeneration = useCallback(() => {
    trackStep("article_cancelled");
    cancelActiveWorkflow();
    setLiveArticleHtml("");
    setLiveCoverDirection("");
    setState("idle");
    showPlayPanel();
  }, [cancelActiveWorkflow, showPlayPanel]);

  const copyArticleHtml = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(article);
      setCopyState("copied");
      trackStep("article_copied");
    } catch {
      setCopyState("error");
    }
  }, [article]);

  const downloadArticleHtml = useCallback(() => {
    trackStep("article_downloaded");
    const title =
      article.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]*>/g, "").trim() ||
      "articulo";
    const slug =
      title
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 60) || "articulo";
    const page = `<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title.replace(/</g, "&lt;")}</title></head>
<body style="margin:0;padding:3rem 1.25rem;background:#0e0f0f">
${article}
</body>
</html>`;
    const url = URL.createObjectURL(new Blob([page], { type: "text/html;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slug}.html`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [article]);

  const loginEditor = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!editorSecret.trim() || editorLoginState === "checking") return;
      setEditorLoginState("checking");
      setEditorLoginMessage("");
      try {
        const response = await fetch("/api/admin/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ secret: editorSecret }),
        });
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        if (!response.ok) throw new Error(data.error || "No se pudo iniciar sesión.");
        isEditorSession = true;
        setIsEditor(true);
        setShowEditorLogin(false);
        setEditorSecret("");
        setEditorLoginState("idle");
        setPublishState("idle");
        setPublishMessage("");
      } catch (loginError) {
        setEditorLoginState("error");
        setEditorLoginMessage(
          loginError instanceof Error ? loginError.message : "No se pudo iniciar sesión."
        );
      }
    },
    [editorLoginState, editorSecret]
  );

  const publishToCommunity = useCallback(async () => {
    if (!article || !communityAccepted || isRefreshingCover || communityState === "reviewing") return;
    setCommunityState("reviewing");
    setCommunityReasons([]);
    trackStep("community_publish_attempt");
    setCeremonyVariant("community");
    try {
      const response = await fetch(
        `/api/community/publish?key=${encodeURIComponent(PUBLIC_KEY)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: article,
            cover,
            authorName: communityAuthor,
            accepted: communityAccepted,
          }),
        }
      );
      const data = (await response.json().catch(() => ({}))) as {
        status?: string;
        reasons?: string[];
        categories?: string[];
        post?: { link?: string };
      };
      trackStep("community_publish_result", {
        status: data.status ?? "error",
        category: data.categories?.[0] ?? "",
      });
      if (response.ok && data.status === "published") {
        setCommunityState("idle");
        setPublishedLink(data.post?.link ?? null);
        setPublishState("published");
        setPublishMessage("¡Tu artículo ya está publicado en El Salto Web!");
        return;
      }
      setCeremonyVariant(null);
      setCommunityState(data.status === "rejected" ? "rejected" : "error");
      setCommunityReasons(
        data.reasons?.length ? data.reasons : ["No se pudo publicar. Inténtalo más tarde."]
      );
    } catch {
      trackStep("community_publish_result", { status: "network_error" });
      setCeremonyVariant(null);
      setCommunityState("error");
      setCommunityReasons(["No se pudo conectar con el servidor. Inténtalo de nuevo."]);
    }
  }, [article, communityAccepted, communityAuthor, communityState, cover, isRefreshingCover]);

  const closeCeremony = useCallback(() => {
    setCeremonyVariant(null);
    publishPanelRef.current?.scrollIntoView({ block: "start" });
  }, []);

  const logoutEditor = useCallback(async () => {
    await fetch("/api/admin/session", { method: "DELETE" }).catch(() => undefined);
    isEditorSession = false;
    setIsEditor(false);
    setConfirmPublish(false);
  }, []);

  const startOver = useCallback(() => {
    if (publishState === "publishing" || communityState === "reviewing") return;
    if (
      publishState !== "published" &&
      !window.confirm(
        "El artículo actual se perderá si no lo has copiado, descargado o publicado. ¿Quieres empezar otra publicación?"
      )
    ) {
      return;
    }
    cancelActiveWorkflow();
    ideaAbortRef.current?.abort();
    ideaAbortRef.current = null;
    setIsDiscoveringIdea(false);
    setIsSpinning(false);
    setSelectedSurprise(null);
    setIsWritingOwn(false);
    setAnswers([]);
    setIngredient("");
    setLandedTerritory(null);
    setLandedTwist(null);
    setTopic("");
    setIdeaSource("manual");
    setArticle("");
    setLiveArticleHtml("");
    setLiveCoverDirection("");
    setCover(null);
    setCoverPrompt("");
    setCoverError("");
    setPublishedLink(null);
    setPublishState("idle");
    setPublishTarget(null);
    setConfirmPublish(false);
    setPublishMessage("");
    setCommunityState("idle");
    setCommunityReasons([]);
    setCommunityAccepted(false);
    setCeremonyVariant(null);
    setState("idle");
    document
      .getElementById("experiencia")
      ?.scrollIntoView({ behavior: "smooth" });
  }, [cancelActiveWorkflow, publishState, communityState]);

  const coverPreviewUrl =
    cover?.source === "generated"
      ? `data:${cover.mimeType};base64,${cover.data}`
      : cover?.source === "unsplash"
      ? cover.url
      : null;

  const liveWordCount = countWords(liveArticleHtml);
  const generationSteps = ["Investigar fuentes", "Redactar artículo", "Preparar borrador"];
  const activeGenerationStep = generationPhase === "researching" ? 0 : generationPhase === "writing" ? 1 : 2;
  const loadingMessage = generationPhase === "researching"
    ? "Buscando y contrastando fuentes en la web"
    : generationPhase === "writing"
    ? "Redactando tu publicación"
    : "Preparando el borrador para revisión";
  const loadingHint = generationPhase === "researching"
    ? "La IA está investigando el tema. El texto aparecerá aquí cuando comience la redacción."
    : generationPhase === "writing"
    ? "El artículo llega en directo. Puedes leerlo mientras se completa."
    : "El texto está completo. Estamos aplicando el formato final.";

  const elapsedLabel = `${String(Math.floor(elapsedSeconds / 60)).padStart(
    2,
    "0"
  )}:${String(elapsedSeconds % 60).padStart(2, "0")}`;

  const coverElapsedLabel = `${String(
    Math.floor(coverElapsedSeconds / 60)
  ).padStart(2, "0")}:${String(coverElapsedSeconds % 60).padStart(2, "0")}`;

  const studioStatus =
    state === "loading"
      ? { label: "Creando publicación", color: "#d7ff52", pulse: true }
      : isDiscoveringIdea
      ? { label: "Buscando idea", color: "#4468ff", pulse: true }
      : publishState === "published"
      ? { label: "Enviado a WordPress", color: "#50c8a8", pulse: false }
      : state === "success"
      ? { label: "Borrador listo para revisar", color: "#ffca3a", pulse: false }
      : { label: "Listo para crear", color: "#50c8a8", pulse: false };

  const directionSummary =
    [selectedContentType?.label, selectedFocus?.label]
      .filter(Boolean)
      .join(" · ") || "Automático";

  const articleTitle =
    article.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]*>/g, "").trim() ||
    topic.trim();

  const isPublished = publishState === "published";
  const continueDraft = () => {
    if (isPublished) startOver();
    else resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const publishLocked =
    isRefreshingCover || publishState === "publishing" || isPublished;

  return (
    <div className="experience-shell min-h-screen text-[#f4f0e6]">
      {ceremonyVariant ? (
        <PublishCeremony
          variant={ceremonyVariant}
          phase={isPublished ? "done" : "working"}
          title={articleTitle}
          coverUrl={coverPreviewUrl}
          link={publishedLink}
          onClose={closeCeremony}
        />
      ) : null}
      <main>
        <section id="experiencia" className="studio-workspace">
          <header className="studio-header press-masthead">
            <div className="flex items-center gap-3">
              <span className="press-masthead-seal">ES</span>
              <div>
                <p className="press-masthead-name">El Salto Web</p>
                <p className="font-mono text-[.62rem] uppercase tracking-[.16em] text-white/45">
                  Estudio editorial con IA
                  {editionDate ? (
                    <span className="hidden sm:inline"> · Edición del {editionDate}</span>
                  ) : null}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-5">
              <p
                aria-live="polite"
                className="hidden items-center gap-2 text-xs font-bold uppercase tracking-[.12em] text-white/45 sm:flex"
              >
                <span
                  className={`h-2 w-2 rounded-full ${studioStatus.pulse ? "status-pulse" : ""}`}
                  style={{ backgroundColor: studioStatus.color }}
                />
                {studioStatus.label}
              </p>
              <Link href="/flujo" className="nav-link hidden md:inline">
                Cómo funciona
              </Link>
            </div>
          </header>

          <SpinStage
            rotation={wheelRotation}
            innerRotation={innerRotation}
            spinning={isSpinning}
            discovering={isDiscoveringIdea}
            landedTerritory={landedTerritory}
            landedTwist={landedTwist}
            pinnedTerritory={pinnedTerritory}
            pinnedTwist={pinnedTwist}
            onPinTerritory={(index) =>
              setPinnedTerritory((current) => (current === index ? null : index))
            }
            onPinTwist={(index) =>
              setPinnedTwist((current) => (current === index ? null : index))
            }
            ingredient={ingredient}
            onIngredientChange={setIngredient}
            onSpin={() => void spinWheel()}
            onWriteOwn={writeOwnIdea}
            elapsedSeconds={ideaElapsedSeconds}
            error={ideaError}
            ideaTitle={selectedSurprise?.title ?? null}
            onShowIdea={showPlayPanel}
            communityEnabled={communityEnabled}
            locked={state === "loading" || state === "success"}
            finished={state === "success" ? (isPublished ? "published" : "draft") : null}
            onContinue={continueDraft}
          />

          {selectedSurprise || isWritingOwn ? (
            <PlayPanel
              key={selectedSurprise?.title ?? "propia"}
              panelRef={playRef}
              idea={selectedSurprise}
              topic={topic}
              onTopicChange={(value) => {
                setTopic(value);
                if (!selectedSurprise) setIdeaSource("manual");
                setError("");
              }}
              answers={answers}
              onAnswer={(index, value) =>
                setAnswers((current) => {
                  const next = [...current];
                  next[index] = value;
                  return next;
                })
              }
              pinnedTwistTitle={pinnedTwist === null ? null : IDEA_TWISTS[pinnedTwist].title}
              onSubmit={handleSubmit}
              onRespin={() => {
                document.getElementById("ruleta")?.scrollIntoView({ behavior: "smooth" });
                void spinWheel();
              }}
              disabled={
                state === "loading" || state === "success" || isDiscoveringIdea || isRefreshingCover
              }
              creating={state === "loading"}
              finished={state === "success" ? (isPublished ? "published" : "draft") : null}
              onContinue={continueDraft}
              onExample={(example) => {
                setTopic(example.topic);
                setIdeaSource("example");
                setError("");
                trackStep("example_selected", { example: example.id });
              }}
              draftSaved={draftSaved && !isPublished}
              onDeleteDraft={startOver}
              deleteDisabled={publishState === "publishing" || communityState === "reviewing"}
              directionSummary={directionSummary}
              direction={
                <>
                <fieldset>
                  <legend className="font-mono text-[.65rem] uppercase tracking-[.12em] text-white/45">
                    Formato
                  </legend>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {CONTENT_TYPES.map((option) => {
                      const isSelected = selectedContentTypeId === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() =>
                            setSelectedContentTypeId((current) =>
                              current === option.id ? null : option.id
                            )
                          }
                          className={`editorial-option ${isSelected ? "is-selected" : ""}`}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <fieldset>
                  <legend className="font-mono text-[.65rem] uppercase tracking-[.12em] text-white/45">
                    Tono
                  </legend>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {EDITORIAL_FOCUSES.map((option) => {
                      const isSelected = selectedFocusId === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() =>
                            setSelectedFocusId((current) =>
                              current === option.id ? null : option.id
                            )
                          }
                          className={`editorial-option ${isSelected ? "is-selected" : ""}`}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
                </>
              }
              error={
                state === "error" ? (
                  <p ref={errorRef} role="alert" className="mt-4 border-l-4 border-[#ff5c35] pl-4 text-sm font-semibold">
                    {error}
                  </p>
                ) : null
              }
            />
          ) : null}
        </section>

        {state === "loading" ? (
          <section
            ref={generationRef}
            id="generacion"
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Generando la publicación"
            data-phase={generationPhase}
            className="ai-theater"
          >
            <div className="ai-theater-ambient" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <div className="press-rays" aria-hidden="true" />
            <div className="ai-theater-grain" aria-hidden="true" />

            <header className="ai-theater-top">
              <p className="step-label flex shrink-0 items-center gap-3 text-[var(--phase)]">
                <span className="ai-live-dot" aria-hidden="true" />
                Generación en directo
              </p>
              <p className="ai-theater-topic" title={topic}>
                «{topic.trim()}»
              </p>
              <div className="flex shrink-0 items-center gap-4">
                <span className="font-mono text-sm tabular-nums text-white/60">
                  {elapsedLabel}
                </span>
                <button
                  type="button"
                  onClick={cancelGeneration}
                  className="ai-theater-cancel"
                >
                  Cancelar <span aria-hidden="true">×</span>
                </button>
              </div>
            </header>

            <ol className="ai-theater-timeline" aria-label="Avance de la publicación">
              {generationSteps.map((label, index) => (
                <li
                  key={label}
                  data-active={index === activeGenerationStep}
                  data-complete={index < activeGenerationStep}
                  aria-current={index === activeGenerationStep ? "step" : undefined}
                >
                  <span className="ai-theater-timeline-bar" aria-hidden="true">
                    <span />
                  </span>
                  <span className="mt-3 flex items-center gap-2">
                    <span aria-hidden="true" className="press-step-dot">
                      {index < activeGenerationStep ? "✓" : `0${index + 1}`}
                    </span>
                    {label}
                    <span className="sr-only">
                      {index === activeGenerationStep
                        ? " · En curso"
                        : index < activeGenerationStep
                        ? " · Listo"
                        : " · Pendiente"}
                    </span>
                  </span>
                </li>
              ))}
            </ol>

            <div
              ref={livePageRef}
              onScroll={(event) => {
                const page = event.currentTarget;
                followLiveDraftRef.current =
                  page.scrollHeight - page.scrollTop - page.clientHeight < 96;
              }}
              className="ai-theater-stage"
              aria-busy="true"
            >
              {liveArticleHtml ? (
                <div className="ai-live-story ai-theater-story">
                  <article
                    className="ia-generated is-streaming"
                    dangerouslySetInnerHTML={{ __html: liveArticleHtml }}
                  />
                </div>
              ) : (
                <div className="ai-theater-intro">
                  <div className="press-sheet press-sheet-mini" aria-hidden="true">
                    <div className="press-sheet-cover">
                      <span className="press-sheet-cover-fallback">ES</span>
                      <span className="press-sheet-roller" />
                    </div>
                    <span className="press-sheet-line" />
                    <span className="press-sheet-line" />
                    <span className="press-sheet-line is-short" />
                  </div>
                  <h2 key={generationPhase} className="ai-theater-headline">
                    {loadingMessage}
                  </h2>
                  <p className="mt-5 max-w-md text-center text-sm leading-relaxed text-white/50">
                    {loadingHint}
                  </p>
                </div>
              )}
            </div>

            <footer className="ai-theater-bottom">
              <p aria-live="polite" className="min-w-0 truncate">
                <span className="text-[var(--phase)]">{loadingMessage}</span>
                {elapsedSeconds >= 45 ? (
                  <span className="hidden text-white/45 md:inline">
                    {" "}· Puede tardar unos minutos, la IA sigue trabajando.
                  </span>
                ) : null}
              </p>
              <div className="flex shrink-0 items-center gap-6 font-mono text-[.68rem] uppercase tracking-[.12em] text-white/45">
                <span>
                  <span className="tabular-nums text-white">{liveWordCount}</span> palabras
                </span>
                <span className="hidden sm:inline">
                  Portada{" "}
                  <span className="text-white">
                    {liveCoverDirection ? "dirigida" : "pendiente"}
                  </span>
                </span>
              </div>
            </footer>
          </section>
        ) : null}

        {state === "success" ? (
          <div className="reading-progress" aria-hidden="true">
            <span ref={readingProgressRef} />
          </div>
        ) : null}

        <section
          ref={resultRef}
          id="resultado"
          className="scroll-mt-6 bg-[#0b0b0a]"
        >
          {state === "success" ? (
            <div className="mx-auto w-full max-w-[1200px] px-5 py-24 sm:px-8 lg:px-14 lg:py-32">
              <header className="reveal relative mb-14 flex flex-col justify-between gap-8 border-b-2 border-[#f4f0e6]/70 pb-8 md:flex-row md:items-end">
                <span
                  key={isPublished ? "published" : "proof"}
                  className="ink-stamp"
                  data-kind={isPublished ? "published" : "proof"}
                  aria-hidden="true"
                >
                  {isPublished ? "Publicado" : "Galerada"}
                </span>
                <div>
                  <p className="step-label text-[#7d97ff]">Prueba de imprenta</p>
                  <h2 className="mt-5 font-serif text-5xl tracking-[-0.045em] sm:text-7xl">
                    Revisa el contenido y decide qué quieres hacer con él.
                  </h2>
                </div>
                <div className="max-w-xs text-sm leading-relaxed text-white/60">
                  <p>{resultMessage}</p>
                  <p className="mt-3 font-semibold text-white">
                    {isPublished
                      ? "Ya ha salido de la imprenta."
                      : "Todavía no se ha enviado a WordPress."}
                  </p>
                </div>
              </header>

              <section className="reveal cover-review mb-20">
                <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                  <div>
                    <p className="step-label text-[#ff5c35]">La portada</p>
                    <h3 className="mt-3 font-serif text-4xl tracking-[-0.04em] sm:text-5xl">
                     Añade una portada si quieres.
                    </h3>
                    <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/55">
                       La portada es opcional: puedes publicar o exportar el artículo sin imagen.
                    </p>
                  </div>
                  {cover?.source === "unsplash" ? (
                    <p className="text-xs text-white/55">
                      Foto de{" "}
                      <a
                        href={cover.attribution.photographerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="border-b border-white/40"
                      >
                        {cover.attribution.photographerName}
                      </a>{" "}
                      en{" "}
                      <a
                        href={cover.attribution.unsplashUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="border-b border-white/40"
                      >
                        Unsplash
                      </a>
                    </p>
                  ) : null}
                </div>

                {coverPreviewUrl || isRefreshingCover || cover?.source === "none" ? <div className="crop-marks">
                <div className="cover-frame">
                  {coverPreviewUrl ? (
                    <Image
                      key={coverPreviewUrl}
                      src={coverPreviewUrl}
                      alt={cover?.alt || "Portada de la pieza"}
                      fill
                      sizes="(max-width: 768px) 100vw, 1100px"
                      unoptimized={cover?.source === "generated"}
                      className="ink-reveal object-cover"
                    />
                  ) : (
                    <div className="grid h-full place-items-center bg-[#151513] px-8 text-center text-[#f4f0e6]">
                      <p className="max-w-md font-serif text-3xl">
                        {cover?.source === "none"
                          ? cover.reason
                          : "La historia está lista, pero aún necesita una portada."}
                      </p>
                    </div>
                  )}
                  {coverPreviewUrl ? (
                    <span className="cover-source-badge">
                      {cover?.source === "generated"
                        ? "Imagen creada con IA"
                        : "Fotografía · Unsplash"}
                    </span>
                  ) : null}
                  {isRefreshingCover ? (
                    <div
                      role="status"
                      className="absolute inset-0 z-10 grid place-items-center bg-black/70 px-8 text-center text-white"
                    >
                      <span className="press-sheet-roller" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-bold uppercase tracking-[0.16em]">
                          {cover
                            ? "Buscando otra mirada…"
                            : "Creando la portada…"}
                        </p>
                        <p className="mt-3 font-mono text-sm tabular-nums text-white/70">
                          {coverElapsedLabel}
                        </p>
                        {!cover ? (
                          <>
                            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/65">
                              Ya puedes revisar el artículo mientras termina la
                              imagen.
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                articleRef.current?.scrollIntoView({
                                  behavior: "smooth",
                                  block: "start",
                                })
                              }
                              className="mt-5 border-b border-white pb-1 text-xs font-bold uppercase tracking-[0.14em]"
                            >
                              Ir al artículo ↓
                            </button>
                          </>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </div>
                </div> : null}

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => refreshCover("generated")}
                    disabled={isRefreshingCover || isPublished || communityState === "reviewing" || publishState === "publishing"}
                    className="cover-action"
                  >
                    {cover ? "Otra versión" : "Generar portada con IA"} <span aria-hidden="true">↻</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => refreshCover("unsplash")}
                    disabled={isRefreshingCover || isPublished || communityState === "reviewing" || publishState === "publishing"}
                    className="cover-action"
                  >
                    Buscar fotografía <span aria-hidden="true">⌕</span>
                  </button>
                  <p className="text-xs text-white/50">
                    Tú eliges. Nada se publica hasta que lo confirmes.
                  </p>
                  {isRefreshingCover && !isEditor ? (
                    <button type="button" className="cover-action" onClick={cancelActiveWorkflow}>Continuar sin esperar la portada</button>
                  ) : null}
                </div>
                {coverError ? (
                  <p role="alert" className="mt-4 border-l-4 border-[#ff5c35] pl-4 text-sm font-semibold">
                    {coverError}
                  </p>
                ) : null}
              </section>

              <div className="crop-marks">
                <EditableStory
                  html={article}
                  onChange={setArticle}
                  apiKey={PUBLIC_KEY}
                  disabled={publishState === "publishing" || communityState === "reviewing" || isPublished}
                  storyRef={articleRef}
                />
              </div>

              <section
                ref={publishPanelRef}
                id="publicar"
                className="reveal publish-decision crop-marks mt-20 scroll-mt-6 bg-[#141412] p-7 text-[#f4f0e6] sm:p-10"
              >
                <div className="grid gap-8 md:grid-cols-[1fr_auto] md:items-end">
                  <div>
                    <p className="step-label text-[#d7ff52]">
                      {isEditor ? "A la rotativa" : communityEnabled ? "Publícalo" : "Llévatelo"}
                    </p>
                    <h3 className="mt-4 max-w-2xl font-serif text-4xl leading-none tracking-[-0.04em] sm:text-5xl">
                      {isEditor
                        ? "La última palabra sigue siendo humana."
                        : communityEnabled
                        ? "Publícalo en El Salto Web."
                        : "Tu artículo, listo para tu web."}
                    </h3>
                    <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/55">
                      {isEditor
                        ? "Guarda un borrador para revisarlo con calma o publícalo ahora con la portada elegida."
                        : communityEnabled
                        ? "Fírmalo y publícalo hoy mismo. Una revisión automática lo comprueba al momento y, si algo no encaja, te dice qué cambiar."
                        : "Copia el HTML con sus estilos y pégalo en tu blog (en WordPress, en un bloque «HTML personalizado»), o descárgalo como página."}
                    </p>
                    <p className="mt-3 max-w-xl text-xs leading-relaxed text-white/45">
                      {isEditor
                        ? "Nada se enviará a WordPress hasta que elijas una de estas opciones."
                        : communityEnabled
                        ? "¿Prefieres tu propia web? Copia el HTML y pégalo en un bloque «HTML personalizado», o descárgalo como página."
                        : "La publicación en El Salto Web está reservada al equipo editorial."}
                    </p>
                  </div>
                  {!isEditor && isPublished && publishedLink ? (
                    <a
                      href={publishedLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="publish-primary text-center"
                    >
                      Ver tu artículo publicado ↗
                    </a>
                  ) : !isEditor ? (
                    <div className="flex flex-col gap-3 sm:flex-row">
                      <button
                        type="button"
                        onClick={downloadArticleHtml}
                        className="publish-secondary"
                      >
                        Descargar .html
                      </button>
                      <button
                        type="button"
                        onClick={copyArticleHtml}
                        className={communityEnabled ? "publish-secondary" : "publish-primary"}
                      >
                        {copyState === "copied"
                          ? "Copiado ✓"
                          : copyState === "error"
                          ? "No se pudo copiar"
                          : "Copiar HTML"}
                      </button>
                    </div>
                  ) : isPublished && publishedLink ? (
                    <a
                      href={publishedLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="publish-primary text-center"
                    >
                      Ver en WordPress ↗
                    </a>
                  ) : (
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => publishPiece("draft")}
                      disabled={publishLocked}
                      className="publish-secondary"
                    >
                      {isRefreshingCover
                        ? "Esperando portada…"
                        : publishState === "publishing" && publishTarget === "draft"
                        ? "Guardando…"
                        : isPublished && publishTarget === "draft"
                        ? "Borrador guardado ✓"
                        : "Guardar como borrador en WordPress"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        confirmPublish
                          ? publishPiece("publish")
                          : setConfirmPublish(true)
                      }
                      disabled={publishLocked}
                      className={`publish-primary ${confirmPublish ? "is-confirming" : ""}`}
                    >
                      {isRefreshingCover
                        ? "Preparando portada…"
                        : publishState === "publishing" && publishTarget === "publish"
                        ? "Publicando…"
                        : isPublished && publishTarget === "publish"
                        ? "Publicado ✓"
                        : confirmPublish
                        ? "Confirmar: publicar ya"
                        : "Publicar ahora ↗"}
                    </button>
                  </div>
                  )}
                </div>

                {!isEditor && communityEnabled && !isPublished ? (
                  <div className="community-publish">
                    <p className="step-label text-[#d7ff52]">Publicar en El Salto Web</p>
                    <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/60">
                      Antes de publicarse, una revisión automática comprueba que el
                      contenido es adecuado: sin spam, sin ataques a personas reales, sin
                      contenido peligroso y dentro de la temática de la web. Si algo no
                      encaja, te diremos qué cambiar.
                    </p>
                    <div className="mt-5 grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
                      <div className="grid gap-4">
                        <label className="grid gap-2 text-xs font-bold text-white/70">
                          Firma (opcional)
                          <input
                            value={communityAuthor}
                            onChange={(event) => setCommunityAuthor(event.target.value)}
                            maxLength={40}
                            placeholder="Tu nombre o alias"
                            disabled={communityState === "reviewing"}
                            className="rounded-full border border-white/20 bg-white/5 px-4 py-2.5 text-sm font-normal text-white outline-none placeholder:text-white/30 focus:border-[#d7ff52]"
                          />
                        </label>
                        <label className="flex items-start gap-3 text-xs leading-relaxed text-white/60">
                          <input
                            type="checkbox"
                            checked={communityAccepted}
                            onChange={(event) => setCommunityAccepted(event.target.checked)}
                            disabled={communityState === "reviewing"}
                            className="mt-0.5 h-4 w-4 accent-[#d7ff52]"
                          />
                          <span>
                            Confirmo que he revisado el artículo, que es adecuado y acepto que se
                            publique en El Salto Web con la firma indicada. El Salto Web puede
                            retirarlo en cualquier momento.
                          </span>
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={publishToCommunity}
                        disabled={
                          !communityAccepted ||
                          isRefreshingCover ||
                          communityState === "reviewing"
                        }
                        className="publish-primary"
                      >
                        {communityState === "reviewing"
                          ? "Revisando…"
                          : isRefreshingCover
                          ? "Esperando portada…"
                          : "Publicar en El Salto Web ↗"}
                      </button>
                    </div>

                    <div aria-live="polite">
                      {communityState === "reviewing" ? (
                        <p role="status" className="mt-5 flex items-center gap-3 text-sm text-white/70">
                          <span className="workflow-spinner rewrite-spinner" aria-hidden="true" />
                          Revisando tu artículo: moderación de contenido y revisión editorial.
                          Suele tardar menos de un minuto.
                        </p>
                      ) : communityState === "rejected" || communityState === "error" ? (
                        <div
                          role="alert"
                          className={`mt-5 border-l-2 pl-4 text-sm ${
                            communityState === "rejected"
                              ? "border-[#ffca3a] text-[#ffe08a]"
                              : "border-[#ff5c35] text-[#ff9b82]"
                          }`}
                        >
                          <p className="font-bold">
                            {communityState === "rejected"
                              ? "Todavía no se puede publicar"
                              : "No se pudo completar la publicación"}
                          </p>
                          <ul className="mt-2 grid gap-1">
                            {communityReasons.map((reason) => (
                              <li key={reason}>{reason}</li>
                            ))}
                          </ul>
                          {communityState === "rejected" ? (
                            <p className="mt-2 text-white/50">
                              Puedes seleccionar el texto del artículo para corregirlo y volver a
                              intentarlo.
                            </p>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {confirmPublish ? (
                  <p role="status" className="mt-5 text-sm text-[#ffca3a]">
                    Se hará público en WordPress de inmediato. Pulsa de nuevo para
                    confirmar o{" "}
                    <button
                      type="button"
                      onClick={() => setConfirmPublish(false)}
                      className="border-b border-current font-bold"
                    >
                      cancelar
                    </button>
                    .
                  </p>
                ) : null}

                {publishMessage ? (
                  <div
                    role={publishState === "error" ? "alert" : "status"}
                    className={`mt-7 border-t pt-5 text-sm ${
                      publishState === "error"
                        ? "border-red-400 text-red-300"
                        : "border-[#d7ff52]/40 text-[#d7ff52]"
                    }`}
                  >
                    {publishMessage}{" "}
                    {publishedLink ? (
                      <a
                        href={publishedLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-2 border-b border-current font-bold"
                      >
                        Abrir en WordPress ↗
                      </a>
                    ) : null}
                  </div>
                ) : null}

                <div className="mt-8 border-t border-white/10 pt-4 text-xs text-white/40">
                  {isEditor ? (
                    <p>
                      Sesión de editor activa ·{" "}
                      <button
                        type="button"
                        onClick={logoutEditor}
                        className="border-b border-current font-bold transition hover:text-white"
                      >
                        Cerrar sesión
                      </button>
                    </p>
                  ) : showEditorLogin ? (
                    <form onSubmit={loginEditor} className="flex flex-col gap-3 sm:flex-row sm:items-center">
                      <label htmlFor="editor-secret" className="font-bold text-white/60">
                        Clave de editor
                      </label>
                      <input
                        id="editor-secret"
                        type="password"
                        autoComplete="current-password"
                        value={editorSecret}
                        onChange={(event) => {
                          setEditorSecret(event.target.value);
                          setEditorLoginState("idle");
                        }}
                        className="min-w-0 flex-1 rounded-full border border-white/20 bg-white/5 px-4 py-2 text-sm text-white outline-none focus:border-[#d7ff52]"
                      />
                      <button
                        type="submit"
                        disabled={!editorSecret.trim() || editorLoginState === "checking"}
                        className="rounded-full bg-[#f4f0e6] px-4 py-2 font-bold text-[#11110f] disabled:opacity-40"
                      >
                        {editorLoginState === "checking" ? "Comprobando…" : "Entrar"}
                      </button>
                      {editorLoginState === "error" ? (
                        <p role="alert" className="text-[#ff9b82]">
                          {editorLoginMessage}
                        </p>
                      ) : null}
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowEditorLogin(true)}
                      className="border-b border-current transition hover:text-white"
                    >
                      ¿Eres del equipo editorial? Accede para publicar
                    </button>
                  )}
                </div>
              </section>

              <button
                type="button"
                onClick={startOver}
                className="mx-auto mt-16 flex items-center gap-3 border-b-2 border-[#f4f0e6]/70 pb-1 text-sm font-bold uppercase tracking-[0.16em]"
              >
                Crear otra publicación <span aria-hidden="true">↻</span>
              </button>
            </div>
          ) : null}

          {state === "success" && !isPublishPanelVisible ? (
            <div className="result-action-bar" role="region" aria-label="Acciones del borrador">
              <p className="hidden min-w-0 truncate text-xs text-white/60 sm:block">
                {isRefreshingCover
                  ? `Preparando portada · ${coverElapsedLabel}`
                  : isPublished
                  ? publishMessage
                  : isEditor
                  ? "Borrador listo · aún no enviado a WordPress"
                  : communityEnabled
                  ? "Artículo listo · publícalo o llévatelo"
                  : "Artículo listo · cópialo o descárgalo"}
              </p>
              <div className="flex flex-1 items-center justify-end gap-2 sm:flex-none">
                <button
                  type="button"
                  onClick={copyArticleHtml}
                  className="publish-secondary result-action-button"
                >
                  {copyState === "copied"
                    ? "Copiado ✓"
                    : copyState === "error"
                    ? "No se pudo copiar"
                    : "Copiar HTML"}
                </button>
                {isPublished && publishedLink ? (
                  <a
                    href={publishedLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="publish-primary result-action-button text-center"
                  >
                    Ver en WordPress ↗
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      publishPanelRef.current?.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                      })
                    }
                    className="publish-primary result-action-button"
                  >
                    {isPublished
                      ? "Ver estado ↓"
                      : isEditor || communityEnabled
                      ? "Revisar y publicar ↓"
                      : "Descargar ↓"}
                  </button>
                )}
              </div>
            </div>
          ) : null}
        </section>
      </main>
    </div>
  );
}
