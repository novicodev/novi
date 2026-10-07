# Landing Novi — dirección producto digital

Fecha: 2026-10-06. Rama: `feat/commercial-home`, worktree `.worktrees/commercial-home`, base `origin/main` (`0ebe61c`). Alcance autorizado en la conversación: rediseño visual de `/`; sin Issue enlazada ni publicación.

## Dirección y composición

60% producto digital, 40% editorial: pantallas reales como protagonistas. Hero asimétrico con una invitación en marco de navegador y fragmentos de otros diseños; sans para producto y utilidad, serif limitada al hero y cierre. Sin nueva paleta: marfil, blanco y tinta existentes. El verde pertenece a Jardín verde, no se convirtió en color global de Novi.

Secuencia: hero → catálogo blanco con scroll horizontal móvil → proceso compacto → base sobre superficie neutra → extras tipográficos → demo interactiva sobre tinta → RSVP breve → FAQ blanca → cierre oscuro.

Se reutilizan `availablePortfolioDemos`, `BASE_INVITATION`, `COMMERCIAL_ADDONS`, `formatAddonPrice`, Wordmark y las siete respuestas de FAQ. No cambia el catálogo, configurador, onboarding, pricing, runtime ni la solicitud. Las demos se identifican como ejemplos, sin testimonios ni cifras inventadas. Plazos y rondas de revisión siguen pendientes de confirmar.

## Interacción

- Carrusel nativo CSS con scroll-snap, foco visible y navegación por teclado. Sin librería ni estado cliente.
- Un iframe diferido apunta a la demo pública existente de Jardín verde. Tiene título, sandbox y enlace para abrirla fuera del marco. Carga solo al aproximarse al viewport; depende de la disponibilidad de esa demo pública.
- Se comprobó la apertura real de la invitación y la visibilidad del contenido interior. El visitante controla el scroll; no hay autoplay añadido por la landing.
- Imágenes y rutas provienen del catálogo. `Ver diseño` lleva al detalle existente; `Ver todos los diseños` y CTAs principales llevan al catálogo.
- FAQ nativa, contenido visible sin JS. Nuevas animaciones limitadas a hover de imágenes, desactivado con reduced motion.

## Evidencia

- Altura a 390 px: antes 7855 px; después 5545 px, reducción de 29.4%, con FAQ cerrada.
- Sin overflow documental a 320, 390, 768 y 1440 px. El catálogo conserva su scroll independiente.
- ArrowRight desplaza el catálogo a 320/390 px. Al enfocar un enlace de un diseño fuera de vista, el contenedor permite alcanzarlo.
- Demo embebida: botón Abrir invitación operativo; `aria-hidden=false` en contenido tras abrir, probado en cuatro anchuras.
- `pnpm test`: 162 archivos y 1331 pruebas pasan.
- `pnpm lint`: 0 errores; 13 warnings previos fuera de la superficie modificada.
- `pnpm typecheck`: pasa.
- `pnpm build`: pasa; `/` estática. Ajustes responsive finales verificados en navegador.
- `git diff --check`: pasa.

Capturas: `390.png`, `1440.png`, `product-390.png`, `product-1440.png`. Las capturas completas pueden omitir la textura de iframes fuera del viewport por composición del navegador; las capturas de producto muestran la demo abierta.

El navegador local usa URL de datos de loopback y clave ficticia. No se probaron escrituras ni flujos de pago/onboarding. No se ejecutaron suites de base de datos. No se desplegó ni se creó merge.
