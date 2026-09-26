# Portfolio comercial con demos Astro

> Registro de la primera implementación (#218). El contrato vigente de P0 (#220, #221) usa seis familias cerradas, páginas Next en `/invitaciones/<slug>` y demos opcionales en `/invitaciones/<slug>/demo`. Para nuevas demos, seguir [la guía operativa](./creating-portfolio-astro-demo.md).

**Estado auditado:** 2026-09-26
**Alcance:** catálogo comercial Novi + un vertical slice Astro saneado. No migra diseños al Shared Runtime y no modifica proyectos históricos.

## 1. Estado actual encontrado

- Novi es una aplicación Next.js 16 App Router. Las rutas públicas existentes son `/`, `/request`, `/start/[token]`, `/[slug]` e `/i/[slug]`; no existía `/invitaciones`.
- `next.config.ts` solo configuraba Server Actions e imágenes públicas de Supabase. No había rewrites, redirects o proxy para demos externas.
- `public/` contenía únicamente assets genéricos y un audio versionado del runtime; no existía un catálogo de thumbnails.
- El proyecto Vercel enlazado es `novi15/novi`, preset Next.js, Root Directory `.`, Node 24. El deployment de producción más reciente consultado estaba `Ready`.
- Vercel reportó **0 dominios** en el equipo. Además, `https://novi.com.co/` mostró un aviso externo “Store Unavailable”; por tanto, el dominio todavía no apunta al deployment de Novi. Resolver DNS/dominio es un prerequisito de publicación, no un problema del portfolio.
- El funnel comercial vigente es `/request`: crea `service_requests`, conserva una referencia idempotente y ofrece WhatsApp como handoff opcional. Después, el equipo convierte la solicitud y entrega onboarding privado en `/start/[token]`.
- El sistema de invitaciones Novi actual usa rutas públicas y snapshots propios del Shared Runtime. El portfolio no debe leer ni escribir esos contratos.

## 2. Proyectos Astro candidatos

Se encontraron más de 15 proyectos Astro locales. Todos los candidatos revisados generan salida estática; varios incluyen JavaScript de cuenta regresiva y algunos consumen Supabase desde el navegador para RSVP/admin. La presencia local o un `dist/` no prueba que estén publicados.

| Diseño comercial | Fuente visual candidata | Mundo observado | Estado para portfolio |
|---|---|---|---|
| Noche de gala | `invitacion-samanta-xv` / `valeria-sepulveda-garces` | Negro, marfil, dorado; editorial nocturno | Primer slice. Se copió y saneó `invitacion-samanta-xv`; no usa Supabase ni assets personales. |
| Jardín encantado | `XV` (Sara) | Verde natural y luz cálida | Fuerte y distinto; requiere reemplazar datos, assets y RSVP. |
| Rosa ceremonial | `invitacion-lussiana` | Rosa empolvado, marfil y champagne | Fuerte; requiere retirar foto, audio, WhatsApp y datos del evento. |
| Cielo de ensueño | `invitacion-danna` / `yurin-danessa-mena` | Azul brumoso, lavanda y dorado | Fuerte; requiere retirar datos, links externos y Supabase/admin. |
| Tierra editorial | `samanta-higuita-marin` | Papel, piedra, tinta y composición editorial | Distinto; requiere saneamiento factual completo. |
| Romance dorado | `invitacion-bella-bestia` | Vino, ornamento clásico y dorado | Añade una dirección distinta; requiere retirar mapa, datos y Supabase/admin. |

Otros proyectos pueden entrar después, pero no conviene publicar variantes casi idénticas antes de validar conversión y mantenimiento con este grupo.

## 3. Comparación de estrategias

| Estrategia | Velocidad | Aislamiento | URL Novi | Coste operativo | Riesgo principal |
|---|---:|---:|---:|---:|---|
| Deployment Astro independiente + rewrite | Alta | Alta | Sí | Bajo | Una demo mal configurada puede romper assets bajo el prefijo. |
| Build estático copiado a Novi | Media | Baja | Sí | Medio | Artefactos generados, caché y releases de múltiples proyectos quedan acoplados al deploy de Next. `public/` usa caché `max-age=0` por defecto y no resuelve por sí solo un `index.html` como página App Router. |
| Subdominios | Alta | Alta | Parcial | Medio | Multiplica DNS/certificados y rompe la continuidad comercial de `/invitaciones/...`. |

## 4. Arquitectura recomendada

Usar **deployments Astro independientes con rewrite externo desde Novi**.

```text
/invitaciones                         catálogo Next.js
/invitaciones/noche-de-gala/*        rewrite conservando el prefijo
                                      ↓
                           deployment Astro independiente
```

Cada demo declara `base: "/invitaciones/<slug>"`, `trailingSlash: "always"` y canonical bajo `novi.com.co`. El deployment de la demo acepta ese prefijo y lo resuelve contra su salida estática. Así `/_astro`, rutas y assets quedan contenidos por slug y no colisionan entre demos.

El catálogo no conoce repositorios, Vercel ni renderer. La tabla operacional slug → origin vive en configuración privada de routing. Cuando un diseño pase a Shared Runtime, se elimina su rewrite y una ruta Novi puede responder en la misma URL sin cambiar la card.

Se descarta el build copiado porque traslada coordinación, artefactos y caché de cada Astro al release principal sin beneficio suficiente. Los subdominios quedan como contingencia solo para una demo incompatible con montaje bajo subruta.

## 5. Contrato del catálogo

`src/lib/portfolio/catalog.ts` mantiene únicamente identidad comercial, copy, thumbnail, URL pública, tags y disponibilidad. `visualWorld` sirve para curaduría/diversidad; no selecciona renderer ni define runtime.

La primera versión contiene seis direcciones. Solo Noche de gala expone demo activa; las demás permiten conservar el interés comercial con `Quiero este diseño` mientras se sanea cada demo.

## 6. Sanitización

El procedimiento operativo y su checklist de publicación están en [Crear una demo Astro para el portfolio](./creating-portfolio-astro-demo.md).

Para cada incorporación:

1. Copiar el proyecto histórico a una identidad de demo independiente.
2. Reemplazar nombres, fotos, fecha, ubicación, textos, teléfonos, WhatsApp, RSVP y enlaces personales.
3. Eliminar invitados, tokens, rutas admin, Supabase, analytics, IDs, secretos y credenciales que no sean necesarios para la demo.
4. Configurar base, canonical, trailing slash y CTA de retorno a Novi.
5. Buscar señales residuales (`http`, `wa.me`, teléfonos, nombres, tokens, Supabase, analytics), construir y revisar móvil/escritorio.
6. Publicar la demo en un deployment nuevo y configurar solo su origin en Novi.

Una nueva venta parte de la demo hacia **otra instancia Astro**. Nunca se edita la demo ni el proyecto original para entregar a un cliente.

## 7. Flujo comercial

```text
/invitaciones
  → /invitaciones/<slug>/
  → /request?design=<slug>
  → service_requests.message conserva “Diseño elegido: <nombre>”
  → conversión administrativa
  → /start/[token]
```

El CTA de la card y el CTA final de la demo usan el mismo parámetro `design`. El servidor acepta exclusivamente slugs del catálogo y rechaza valores arbitrarios.

## 8. Riesgos técnicos

- **Dominio:** hoy `novi.com.co` no apunta a Vercel. Debe corregirse antes de probar URLs comerciales reales.
- **Assets/base:** rutas absolutas históricas como `/foto.jpg` o `/_astro/...` se rompen si la demo no se adapta al prefijo.
- **Rutas internas:** cada link y formulario debe conservar el mount path o volver explícitamente a Novi.
- **Canonical:** una demo no debe canonicalizar su URL `vercel.app`.
- **Caché:** assets con hash pueden usar caché inmutable; HTML no debe fijarse indefinidamente.
- **Privacidad:** una búsqueda textual no sustituye revisión visual de fotos, videos, audios y contenido embebido.
- **Fallo del origin:** el proxy depende del deployment externo; monitoreo y rollback siguen siendo por demo.

## 9. Plan pequeño y ordenado

1. Corregir el dominio Novi y desplegar la demo Noche de gala en un proyecto Vercel independiente.
2. Configurar `NOVI_NIGHT_GALA_DEMO_ORIGIN` en Novi y validar HTML, `/_astro`, canonical, trailing slash, navegación atrás y CTA.
3. Publicar `/invitaciones` con seis entradas y una sola demo activa.
4. Medir consultas/conversión y corregir el proceso de saneamiento.
5. Sanear una demo por mundo, sin superar inicialmente 6–10 direcciones.
6. Sustituir gradualmente rewrites por rutas Shared Runtime cuando cada preset esté listo, sin cambiar el catálogo.
