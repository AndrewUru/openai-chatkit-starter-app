# Laboratorio IA · Estudio editorial de El Salto Web

[![MIT License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
![NextJS](https://img.shields.io/badge/Built_with-NextJS-blue)
![OpenAI API](https://img.shields.io/badge/Powered_by-OpenAI_API-orange)

Experimento en Next.js 15 que convierte ideas sobre tecnología, IA y desarrollo web en artículos editables. Los visitantes pueden exportarlos o, cuando la publicación comunitaria está habilitada, firmarlos y enviarlos a una revisión automática antes de publicarlos en El Salto Web. Las rutas de ChatKit siguen disponibles para embebidos opcionales.

## Estado actual
- La portada ofrece dos caminos, sin cuestionarios: girar la ruleta (seis tipos de pieza × seis formas de contarla) o proponer una publicación propia. Los temas son de programación e inteligencia artificial.
- El resultado es un borrador de artículo que puede editarse y revisarse. El texto se guarda localmente en el navegador; ni la portada ni las credenciales se guardan en el borrador local.
- `/api/article-stream` genera el artículo en directo, y `/api/workflow` lo finaliza. La portada es opcional para visitantes y automática para editores. Se puede generar con `gpt-image-2` o buscar en Unsplash si está configurado.
- La interfaz permite regenerar la portada, buscar una alternativa en Unsplash y revisar toda la pieza antes de decidir.
- `/api/publish` está reservado a editores autenticados; permite guardar como borrador o publicar. `/api/community/publish` requiere aceptación explícita, moderación, revisión editorial y cupos de publicación.
- Infraestructura ChatKit lista para usar el web component: `/api/create-session` genera el `client_secret`, `/api/chatkit-script` proxya `chatkit.js`, con el componente `components/ChatKitPanel.tsx` y la configuración base en `lib/config.ts`.
- Las páginas `/docs` y `/flujo` explican cómo preparar encargos verificables y trabajar por fases con Codex.

## Requisitos rápidos
- Node.js 18 o superior.
- Clave de OpenAI con acceso al modelo de texto configurado y `gpt-image-2`.
- WordPress con REST API, usuario/app password y categoría (ID 20 por defecto en la demo).
- (Opcional) Workflow publicado de ChatKit si vas a embebir el widget.

## Variables de entorno
Crea un `.env.local` con algo parecido:

```bash
OPENAI_API_KEY=sk-...
OPENAI_TEXT_MODEL=gpt-5.6-luna
OPENAI_IMAGE_MODEL=gpt-image-2
PUBLIC_EXPERIMENT_KEY=demo2025
NEXT_PUBLIC_PUBLIC_EXPERIMENT_KEY=demo2025
WORDPRESS_BASE_URL=https://tu-sitio.com
WORDPRESS_USERNAME=editor
WORDPRESS_APP_PASSWORD=app-password
NEXT_PUBLIC_CHATKIT_WORKFLOW_ID=wrk_...
# Opcionales
UNSPLASH_ACCESS_KEY=...
OPENAI_API_BASE=https://api.openai.com
CHATKIT_API_BASE=https://api.openai.com
CHATKIT_SCRIPT_SOURCE=http://localhost:3000/chatkit.js
NEXT_PUBLIC_CHATKIT_SCRIPT_URL=/api/chatkit-script
```

Notas rápidas:
- `OPENAI_TEXT_MODEL` configura el modelo que genera el artículo; si se omite, se usa `gpt-5.6-luna`.
- `PUBLIC_EXPERIMENT_KEY` es la llave que valida `/api/workflow`; debe coincidir con `NEXT_PUBLIC_PUBLIC_EXPERIMENT_KEY` que envía el cliente (el UI usa `demo2025` como valor de fallback).
- `UNSPLASH_ACCESS_KEY` activa la búsqueda manual y el fallback fotográfico. La clave permanece únicamente en el servidor.
- La creación no publica automáticamente: WordPress solo se invoca al confirmar borrador o publicación desde la vista previa.
- `OPENAI_API_BASE` y `CHATKIT_API_BASE` permiten apuntar a endpoints propios si los necesitas.
- `CHATKIT_SCRIPT_SOURCE`/`NEXT_PUBLIC_CHATKIT_SCRIPT_URL` controlan de dónde se descarga `chatkit.js` para el componente web.
- `NEXT_PUBLIC_CHATKIT_WORKFLOW_ID` se usa al crear sesiones de ChatKit.

## Puesta en marcha
1) Instala dependencias: `npm install`.
2) Arranca en local: `npm run dev` y abre `http://localhost:3000`; gira la ruleta o propón una publicación y créala.
3) Build de producción: `npm run build`. Añade tu dominio al allowlist de OpenAI si vas a usar ChatKit en producción.

## Medición de la activación (fase 1)

1. Activa **Web Analytics** en el panel del proyecto de Vercel para medir visitas. El layout ya incluye su componente `Analytics`.
2. En un plan Hobby deja `NEXT_PUBLIC_VERCEL_CUSTOM_EVENTS=off`. Por defecto, `/api/funnel` registra los eventos `ESW_FUNNEL` en los runtime logs; su retención depende del plan y no equivale a un historial durable.
3. Para analizar un embudo de forma durable en Hobby, opcionalmente crea un proyecto EU de PostHog, revisa la información de privacidad/consentimiento aplicable al sitio y configura `FUNNEL_PROVIDER=posthog` y `FUNNEL_POSTHOG_PROJECT_TOKEN` (solo servidor). No se crea un proyecto ni se transmite información a PostHog hasta configurar el token. Alternativamente, con un plan de Vercel compatible, usa `NEXT_PUBLIC_VERCEL_CUSTOM_EVENTS=on` y reconstruye el despliegue. Usa `FUNNEL_PROVIDER=off` para deshabilitar los registros del endpoint.
4. Construye el embudo `studio_view` → `article_started` → `article_generated` → `community_publish_attempt` → `community_publish_result` con `status=published`. Analiza también `article_failed`, `article_cancelled`, `example_selected`, `idea_started`/`idea_generated`, `cover_requested` y las exportaciones.

Los eventos contienen valores de una lista cerrada (origen de la idea, estado y categoría de rechazo, no el motivo en texto libre). No incluyen argumentos escritos, artículos, nombres, enlaces, credenciales ni direcciones IP de los visitantes; el identificador aleatorio del embudo dura solo mientras la página está abierta. El seguimiento del embudo excluye a editores y respeta DNT/GPC; no es una medición de usuarios únicos entre recargas. Como cualquier telemetría de cliente, es orientativa y no una fuente de verdad contable. Las visitas de Vercel se miden por separado.

Prueba los eventos con `npm run test:funnel` y la dirección de portadas con `npm run test:covers`; la traza del agente, con `npm run test:agent` (Node 22+). No publiques nada en WordPress para probar el embudo: utiliza un entorno de prueba o respuestas simuladas.

## Flujo de generación y publicación
- La UI envía primero el briefing con `action: "article"` a `/api/workflow?key=<PUBLIC_EXPERIMENT_KEY>`.
- `generateEditorialPackage` usa Structured Outputs para devolver el HTML y un `cover_prompt` derivados de la misma escena y aportación humana.
- Mientras la IA trabaja, `/api/idea` y `/api/article-stream` emiten eventos `activity` (NDJSON) con sus búsquedas, páginas y análisis reales; `components/AgentRun.tsx` los muestra como traza del agente junto al borrador en directo.
- La UI muestra el plan y solicita después la portada con `action: "cover"`, sin bloquear la lectura.
- `generateAiCover` solicita a `gpt-image-2` una portada horizontal WebP con la escena de `cover_prompt` y uno de los estilos de `lib/cover-art.ts`, evitando los últimos usados en ese navegador; `searchUnsplashCover` busca con la línea `BUSCAR FOTO` de la misma dirección.
- Después de la revisión, `/api/publish` crea el post con estado `draft` o `publish`.

## Personalización
- Ajusta el prompt en `lib/editorial-generation.ts`, los temas de la ruleta en `lib/idea-discovery.ts`, los estilos de portada en `lib/cover-art.ts` y los estilos inline en `lib/wordpress-article.ts` (mantén en sync con `.ia-generated` en `app/globals.css`).
- Cambia categoría/estado de WordPress en `publishToWordPress` y en `app/api/publish/route.ts`.
- Modifica el copy/estados del formulario en `components/ArticleGenerator.tsx`.
- Si usas el widget de ChatKit, personaliza tema y prompts en `lib/config.ts` y los handlers en `components/ChatKitPanel.tsx`.

## Rutas y archivos clave
- UI: `app/App.tsx`, `app/page.tsx`, `app/publish/page.tsx`, `components/ArticleGenerator.tsx`, `components/Navbar.tsx`.
- API: `app/api/workflow/route.ts`, `app/api/publish/route.ts`, `app/api/create-session/route.ts`, `app/api/chatkit-script/route.ts`.
- Contenido de apoyo: `app/docs/page.tsx`, `app/flujo/page.tsx`, estilos `app/globals.css`.

## Licencia
[MIT](LICENSE)
