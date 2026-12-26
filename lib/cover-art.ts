// Art direction for generated covers. Each style is a different medium, palette and
// text treatment, so two covers in a row never look like the same template.

export type CoverStyle = {
  id: string;
  medium: string;
  palette: string;
  light: string;
  /** How the headline appears. Null: the cover carries no text at all. */
  headline: string | null;
  /** Only for styles that need a specific camera; the rest get a random framing. */
  framing?: string;
};

export const COVER_STYLES: CoverStyle[] = [
  {
    id: "plastilina",
    medium: "escena de animación stop-motion modelada en plastilina, con huellas de dedos y pequeñas imperfecciones",
    palette: "naranja mandarina, azul petróleo, rosa chicle y crema",
    light: "focos de plató en miniatura con sombras cortas y suaves",
    headline: "letras de plastilina modeladas a mano, apoyadas dentro de la escena",
  },
  {
    id: "risografia",
    medium: "ilustración impresa en risografía a tres tintas, con trama de puntos y registro ligeramente desplazado",
    palette: "rosa flúor, azul medio y amarillo sobre papel crudo",
    light: "sin luz realista: el volumen se construye con tramas y tintas superpuestas",
    headline: "titular en mayúsculas gruesas impreso con una de las tintas",
  },
  {
    id: "fotografia-flash",
    medium: "fotografía espontánea con flash directo, estética de reportaje analógico de los noventa",
    palette: "colores reales y saturados, fondo oscuro que cae a negro",
    light: "flash frontal duro, sombra marcada detrás del sujeto y grano de película",
    headline: null,
  },
  {
    id: "isometrica",
    medium: "ilustración isométrica de un pequeño mundo mecánico lleno de detalles que explican cómo funciona el tema",
    palette: "verde menta, coral, azul marino y mostaza",
    light: "luz uniforme con sombras geométricas a 45 grados",
    headline: "titular rotulado sobre un elemento del propio mundo, siguiendo su perspectiva",
    framing: "vista isométrica elevada con la escena completa recortada sobre un color plano",
  },
  {
    id: "collage",
    medium: "collage de recortes de papel, fotografías antiguas en blanco y negro y formas de color cortadas a tijera",
    palette: "rojo tomate, celeste, negro y papel envejecido",
    light: "bordes de papel visibles con sombras finas entre capas",
    headline: "titular compuesto con letras recortadas de distintos tamaños",
  },
  {
    id: "comic",
    medium: "viñeta de cómic europeo de línea clara, con personajes expresivos y un momento de acción congelado",
    palette: "colores planos vivos: amarillo, rojo, turquesa y negro de contorno",
    light: "sombras planas de tinta sin degradados",
    headline: "titular rotulado a mano en una cartela de narrador",
  },
  {
    id: "pixel-art",
    medium: "escena de videojuego en pixel art de 16 bits, con escenario por capas y sprites reconocibles",
    palette: "violeta nocturno, cian, magenta y dorado",
    light: "luces de neón y ventanas iluminadas resueltas con píxeles",
    headline: "titular con tipografía de píxeles, como la pantalla de título de un juego",
    framing: "vista lateral de plataforma con primer plano, plano medio y fondo diferenciados",
  },
  {
    id: "maqueta-papel",
    medium: "maqueta tridimensional hecha con cartulina plegada y troquelada, fotografiada en estudio",
    palette: "un único color dominante intenso en varios tonos, con un detalle en su complementario",
    light: "luz lateral cálida que proyecta sombras largas entre los pliegues",
    headline: "titular troquelado en la propia cartulina",
  },
  {
    id: "grabado",
    medium: "grabado en linóleo con trazos de gubia visibles y negros densos",
    palette: "tinta negra y rojo óxido sobre papel marfil",
    light: "contraste absoluto, volumen creado con líneas talladas",
    headline: "titular tallado en bloque de madera, como un cartel antiguo",
  },
  {
    id: "macro",
    medium: "macrofotografía de un componente, material o mecanismo real, con texturas que normalmente no se ven",
    palette: "los colores naturales del material, con un reflejo de color inesperado",
    light: "luz rasante y profundidad de campo muy reducida",
    headline: null,
    framing: "primerísimo plano que llena todo el encuadre y roza la abstracción",
  },
  {
    id: "cartel-tipografico",
    medium: "cartel tipográfico experimental donde las letras se deforman, se apilan o se rompen para representar la idea",
    palette: "dos colores en choque, por ejemplo verde ácido y violeta, o bermellón y celeste",
    light: "color plano, sin sombras",
    headline: "el titular es el protagonista absoluto y ocupa casi toda la imagen",
    framing: "composición frontal con las letras cortadas por el borde sin perder legibilidad",
  },
  {
    id: "retrofuturismo",
    medium: "pintura gouache de divulgación científica de los años setenta, optimista y llena de maquinaria imposible",
    palette: "ocre, naranja quemado, verde azulado y crema",
    light: "atardecer amplio con atmósfera polvorienta",
    headline: null,
  },
  {
    id: "plano-tecnico",
    medium: "lámina técnica explotada, dibujada a tinta, que desmonta el sujeto en piezas flotantes con líneas de guía sin rotular",
    palette: "azul cianotipo y líneas blancas con una sola pieza en naranja",
    light: "dibujo lineal sin iluminación",
    headline: "titular pequeño en el cajetín de la lámina, legible y con mucho contraste",
    framing: "vista explotada sobre un eje diagonal",
  },
  {
    id: "bordado",
    medium: "bordado y parches de fieltro cosidos a mano sobre tela gruesa, con hilos sueltos y puntadas visibles",
    palette: "verde bosque, frambuesa, mostaza y lino",
    light: "luz de ventana que revela el relieve del hilo",
    headline: "titular bordado con hilo grueso",
  },
  {
    id: "escena-cinematografica",
    medium: "fotograma de cine rodado en un lugar real y poco habitual para el tema, con una acción a medias",
    palette: "contraste de luz de sodio y azul de noche",
    light: "una fuente de luz dentro de la escena, con humo, lluvia o polvo en el aire",
    headline: null,
  },
  {
    id: "render-juguete",
    medium: "render 3D de juguetes de plástico brillante e inflables, con proporciones exageradas",
    palette: "colores caramelo sobre un fondo liso muy saturado",
    light: "luz de estudio con reflejos especulares nítidos",
    headline: "titular en letras infladas tridimensionales que interactúan con el sujeto",
  },
];

const FRAMINGS = [
  "vista cenital, con los elementos ordenados sobre una superficie",
  "contrapicado a ras de suelo que hace enorme al sujeto",
  "plano muy abierto con el sujeto diminuto frente a un entorno inmenso",
  "simetría frontal estricta, como un decorado",
  "diagonal dinámica con el sujeto entrando o saliendo del encuadre",
  "primer término desenfocado y la acción descubierta detrás",
];

// Where the scene takes place. Drawn here because the model cannot see earlier covers
// and, left alone, keeps returning to the same few metaphors.
const COVER_WORLDS = [
  "una cocina profesional en plena hora punta", "un puerto o un barco de carga", "un circo ambulante",
  "la relojería y los mecanismos de precisión", "la apicultura", "una obra de construcción",
  "el fondo del mar", "un teatro visto entre bambalinas", "una competición deportiva",
  "un taller de costura o un telar", "una excavación arqueológica", "un mercado callejero",
  "la alta montaña", "una imprenta antigua", "un aeropuerto", "un hospital veterinario",
  "una fábrica de juguetes", "un huerto o un invernadero", "un faro durante una tormenta",
  "una orquesta ensayando", "un parque de atracciones", "un laboratorio de química",
  "una oficina de correos", "un taller mecánico", "una granja", "una estación de tren",
  "un museo de noche", "un observatorio astronómico", "una partida de un juego de mesa",
  "una panadería de madrugada", "un desguace", "una expedición polar",
] as const;

export function pickCoverWorld(random: () => number = Math.random): string {
  return COVER_WORLDS[Math.floor(random() * COVER_WORLDS.length)];
}

/** `avoid` lists recent style ids, most recent first. */
export function pickCoverStyle(avoid: string[] = [], random: () => number = Math.random): CoverStyle {
  const fresh = COVER_STYLES.filter(({ id }) => !avoid.includes(id));
  const pool = fresh.length ? fresh : COVER_STYLES.filter(({ id }) => id !== avoid[0]);
  return pool[Math.floor(random() * pool.length)];
}

function readLabel(direction: string, label: string): string {
  const match = direction.match(new RegExp(`${label}:\\s*["“”]?([^\\n"“”]+)`, "i"));
  return match?.[1]?.replace(/\s+/g, " ").trim() ?? "";
}

/** The direction without its labelled lines: only what the image shows. */
export function coverScene(direction: string): string {
  return direction
    .replace(/(?:TEXTO EN PORTADA|BUSCAR FOTO):\s*(?:["“”][^\n"“”]*["“”]|[^\n]*)/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function coverHeadline(direction: string): string {
  return readLabel(direction, "TEXTO EN PORTADA").slice(0, 72);
}

export function coverPhotoQuery(direction: string): string {
  return (readLabel(direction, "BUSCAR FOTO") || coverScene(direction)).slice(0, 80);
}

export function buildCoverImagePrompt(
  direction: string,
  style: CoverStyle,
  random: () => number = Math.random
): string {
  const headline = coverHeadline(direction);
  const framing = style.framing ?? FRAMINGS[Math.floor(random() * FRAMINGS.length)];
  const text =
    style.headline && headline
      ? `Incluye una sola vez, escrito exactamente así, el texto "${headline}". Tratamiento: ${style.headline}. Debe leerse en una miniatura de móvil y quedar lejos de los bordes. No añadas ningún otro texto.`
      : "La imagen no lleva titular ni ningún texto, letra o número: la idea se entiende solo con la escena.";

  return `
Crea la imagen horizontal de portada de un artículo sobre programación e inteligencia artificial.

ESCENA
${coverScene(direction)}

ESTILO (obligatorio; prevalece sobre cualquier indicación estética de la escena)
- Técnica: ${style.medium}.
- Encuadre: ${framing}.
- Paleta: ${style.palette}.
- Luz: ${style.light}.

TEXTO
${text}

REGLAS
- La técnica debe reconocerse a primera vista y mantenerse en toda la imagen.
- Un sujeto protagonista claro, propio de este artículo, que está haciendo algo o al que le ocurre algo.
- El sujeto principal queda en la franja central para resistir recortes a 16:9 y 1:1.
- Sin logotipos, marcas de agua ni interfaces de aplicaciones reales.
- Evita los tópicos de la IA y del código: robots humanoides, cerebros luminosos, hologramas, redes de nodos brillantes, lluvia de código, personas ante un portátil y pantallas como único sujeto.
- Evita el atrezo de escritorio: tazas, café, libretas, libros apilados, gafas, lápices, plantas y velas.
`.trim();
}
