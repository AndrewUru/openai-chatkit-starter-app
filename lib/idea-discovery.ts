import type { AgentActivity } from "./agent-activity";

export type IdeaTerritory = {
  id: string;
  number: string;
  title: string;
  signal: string;
  instruction: string;
};

export type IdeaSource = {
  title: string;
  url: string;
};

export type IdeaTwist = {
  id: string;
  title: string;
  signal: string;
  instruction: string;
};

export type DiscoveredIdea = {
  number: string;
  territory: string;
  twistId: string | null;
  title: string;
  signal: string;
  prompt: string;
  sources: IdeaSource[];
};

export type IdeaStreamEvent =
  | { type: "activity"; activity: AgentActivity }
  | { type: "done"; data: DiscoveredIdea }
  | { type: "error"; message: string };

export const IDEA_TERRITORIES: IdeaTerritory[] = [
  {
    id: "tutorial",
    number: "01",
    title: "Manos al código",
    signal: "Construye paso a paso algo útil con código e IA",
    instruction:
      "Propón un tutorial práctico de programación con inteligencia artificial: integrar la API de un modelo, crear un agente con herramientas, montar un RAG, escribir un servidor MCP, generar pruebas o automatizar una tarea de desarrollo. Parte de un problema concreto de quien programa. Define qué se construirá, el lenguaje y las librerías, los fragmentos de código imprescindibles y cómo comprobar que funciona. Prioriza documentación oficial.",
  },
  {
    id: "opinion",
    number: "02",
    title: "Criterio propio",
    signal: "Pon una decisión técnica encima de la mesa",
    instruction:
      "Encuentra una decisión técnica que divida a quienes programan con o para la IA: agente o flujo determinista, RAG o ajuste fino, modelo abierto o API comercial, framework de agentes o código propio, cuánto código generado aceptar sin revisarlo, tipado estricto o prototipo rápido. Plantea una opinión argumentada con mantenimiento, rendimiento, coste, seguridad y complejidad. Evita posiciones absolutas y no atribuyas al autor experiencias que no estén documentadas.",
  },
  {
    id: "trend",
    number: "03",
    title: "Del cambio al uso",
    signal: "Explica qué novedad cambia tu forma de programar",
    instruction:
      "Busca una novedad verificable y reciente que afecte a quien programa: una versión de un lenguaje, framework o editor, un modelo nuevo, un cambio en una API, un estándar o una función de los agentes de programación. Explica qué cambia en el código o en el flujo de trabajo, qué limitaciones tiene y cuándo merece la pena adoptarla. Prioriza cambios con aplicación concreta sobre anuncios llamativos.",
  },
  {
    id: "case-study",
    number: "04",
    title: "Desde mi GitHub",
    signal: "Explora cómo está construido un proyecto real",
    instruction:
      "Selecciona un repositorio público de https://github.com/AndrewUru que use inteligencia artificial o que pueda ampliarse con ella, y propón un caso de estudio basado en su código, README y estructura. Centra el artículo en una funcionalidad, integración o decisión técnica concreta y en los aprendizajes de programación que deja, con enlaces al repositorio y a los archivos relevantes. Distingue las funcionalidades implementadas de las propuestas o pendientes. Si deriva de una plantilla o proyecto externo, reconoce su origen y no atribuyas todo el desarrollo al autor. No inventes motivaciones, métricas, resultados ni usos en producción. Si no puedes acceder al contenido del repositorio, indícalo y solicita el material necesario.",
  },
  {
    id: "discovery",
    number: "05",
    title: "En el radar",
    signal: "Encuentra una herramienta para programar mejor",
    instruction:
      "Descubre una librería, un repositorio de código abierto, un modelo abierto, un servidor MCP o una herramienta de desarrollo relacionada con la IA. Explica qué problema de programación resuelve, cómo encaja en un proyecto, cómo es su uso mínimo en código y qué comprobar antes de adoptarla: licencia, mantenimiento, rendimiento, seguridad y dependencia del proveedor. Evita listas genéricas de herramientas.",
  },
  {
    id: "experiment",
    number: "06",
    title: "Laboratorio IA",
    signal: "Prueba un modelo o agente y mide sus límites",
    instruction:
      "Propón un experimento acotado y reproducible de programación con IA: comparar modelos en una tarea de código, medir un agente ante errores reales, evaluar un sistema de búsqueda semántica o ejecutar un modelo en local. Define una pregunta, un prototipo mínimo y criterios observables como aciertos, coste o latencia. Preséntalo como una prueba pendiente, sin dar por hecho que funcionará ni atribuir resultados al autor.",
  },
];

// El anillo interior de la ruleta: cambia cómo se cuenta la pieza, nunca los hechos.
export const IDEA_TWISTS: IdeaTwist[] = [
  {
    id: "al-reves",
    title: "Al revés",
    signal: "Empieza por lo que sale mal",
    instruction:
      "Dale la vuelta al planteamiento habitual: arranca por el fallo, el coste oculto o el caso en que no conviene, y desde ahí llega a lo que sí funciona. La contradicción debe sostenerse con argumentos y fuentes, no con provocación.",
  },
  {
    id: "sin-jerga",
    title: "Sin jerga",
    signal: "Que lo entienda quien nunca ha programado",
    instruction:
      "Escribe para alguien listo que nunca ha programado. Explica cada concepto con una comparación cotidiana antes de nombrarlo y no uses ninguna sigla sin traducirla. Conserva la precisión: simple no significa falso.",
  },
  {
    id: "veinte-euros",
    title: "Con 20 €",
    signal: "Todo tiene que caber en ese presupuesto",
    instruction:
      "Impón un presupuesto máximo de 20 euros al mes. Cada decisión se justifica por lo que cuesta y por lo que se renuncia a cambio. Usa solo precios verificados en fuentes consultadas y, si alguno no se puede confirmar, dilo.",
  },
  {
    id: "receta",
    title: "Receta",
    signal: "Ingredientes, pasos y punto de cocción",
    instruction:
      "Estructura la pieza como una receta de cocina: ingredientes, tiempo, dificultad, pasos, el error que la arruina y cómo saber que está en su punto. La metáfora ordena el texto, pero el contenido técnico debe ser real y utilizable.",
  },
  {
    id: "juicio",
    title: "Juicio",
    signal: "Fiscal, defensa y veredicto",
    instruction:
      "Sienta la tecnología o la decisión en el banquillo: acusación, defensa, pruebas y veredicto razonado. Se juzga una idea o una tecnología, nunca a una persona o empresa concreta. Los dos lados deben presentar su mejor argumento y las pruebas deben enlazar a fuentes.",
  },
  {
    id: "detective",
    title: "Detective",
    signal: "Un misterio, pistas y una explicación",
    instruction:
      "Plantea la pieza como una investigación: un síntoma o una pregunta extraña, pistas que se examinan una a una, una hipótesis falsa que se descarta y la explicación final. No inventes sucesos ni víctimas: las pistas son hechos verificables.",
  },
];

export function findIdeaTwist(id: string | null | undefined): IdeaTwist | undefined {
  return IDEA_TWISTS.find((twist) => twist.id === id);
}

// Programación e inteligencia artificial: cada giro toma uno al azar para que las
// ideas no se concentren siempre en los mismos asuntos.
export const IDEA_BEATS = [
  "agentes de programación: cómo darles contexto, límites y tareas verificables",
  "revisión de código generado por IA: qué mirar y qué errores se cuelan",
  "pruebas automáticas escritas con ayuda de modelos",
  "depuración con IA: del mensaje de error a la causa real",
  "refactorizar código heredado con asistencia de modelos",
  "salidas estructuradas y validación de esquemas con TypeScript o Python",
  "uso de herramientas y llamadas a funciones desde un modelo",
  "servidores MCP: diseño, permisos y pruebas",
  "arquitectura de agentes: memoria, estado, reintentos y supervisión",
  "RAG desde el código: fragmentación, recuperación y evaluación",
  "embeddings y búsqueda vectorial con PostgreSQL",
  "streaming de respuestas de IA en React y Next.js",
  "modelos abiertos en local: cuantización, memoria y rendimiento",
  "inferencia en el navegador con WebGPU o WebAssembly",
  "evaluaciones automáticas de prompts y modelos en integración continua",
  "observabilidad de aplicaciones con IA: trazas, errores y costes",
  "control de tokens, caché de prompts y latencia en producción",
  "seguridad: inyección de prompts, secretos y ejecución de código no fiable",
  "Python para IA: librerías, entornos y rendimiento",
  "TypeScript en proyectos con IA: tipos, SDK y contratos entre servicios",
  "Rust o Go en herramientas e infraestructura de IA",
  "Git y flujos de trabajo cuando varios agentes tocan el mismo repositorio",
  "documentación y especificaciones que entienden personas y agentes",
  "algoritmos y estructuras de datos que hay detrás de los modelos",
  "cómo funciona un transformer explicado con código pequeño",
  "ajuste fino y destilación de modelos pequeños para tareas concretas",
  "visión por computador y modelos multimodales desde una API",
  "reconocimiento y síntesis de voz en tiempo real",
  "bases de datos y SQL generados por IA: precisión y permisos",
  "colas, trabajos en segundo plano y tareas largas con modelos",
  "accesibilidad y calidad del frontend generado por IA",
  "aprender a programar hoy sin delegar el razonamiento en la IA",
] as const;

export function pickIdeaBeat(): string {
  return IDEA_BEATS[Math.floor(Math.random() * IDEA_BEATS.length)];
}

export function findIdeaTerritory(
  id: string
): IdeaTerritory | undefined {
  return IDEA_TERRITORIES.find((territory) => territory.id === id);
}