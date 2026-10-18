# Consolidación de templates: validación local

2026-10-18 · `codex/296-template-consolidation`, derivada de PR #297
(`4e02687`) con `origin/main` (`9a3f2bf`) incorporado. La consolidación se
entrega para revisión dentro del PR #297 existente; el gate visual conserva
su estado pendiente hasta una decisión explícita. El delta en src/ elimina 1.011 líneas netas
(incluye pruebas); la mayoría de archivos afectados son movimientos. No hay publicación ni despliegue productivo.

## Resultados finales

| Comando | Resultado |
| --- | --- |
| `pnpm install --frozen-lockfile --offline --ignore-scripts` | Dependencias locales instaladas; lockfile/dependencias sin cambios |
| `pnpm lint` | 0 errores, 13 warnings preexistentes |
| `pnpm typecheck` | Pass |
| `pnpm test` | 177 archivos / 1.423 pruebas pass |
| `pnpm build` | Pass dentro del webServer de Playwright, con env local inyectado |
| `pnpm seed:admin` | Admin local preparado |
| `NOVI_TEST_SUPABASE_WORKDIR=/home/emflocar/Data/worktrees/novi-296-local-stack pnpm test:integration --maxWorkers=2` | 34 archivos / 191 pruebas pass |
| `pnpm test:e2e e2e/rosa-release.spec.ts e2e/shared-runtime-publication.spec.ts e2e/public-invitation-token.spec.ts e2e/legacy-edit-publish.spec.ts --workers=1` | 12 pass, 41.1s incluido build/start |
| `pnpm test:runtime-bundle` | Pass: islas de ambas releases emitidas y preview sin módulos legacy |
| `git diff --check` | Pass |

Solo `.env.test.local` y stack 127.0.0.1:55351/55352. Los tests nunca usan
credenciales alojadas. No se resetea la base local. Para preparar este stack se
aplicó **únicamente** la migración ya existente de main
`20261016000950_meta_whatsapp_contact.sql` mediante
`supabase migration up --local --workdir /home/emflocar/Data/worktrees/novi-296-local-stack`.
La CLI confirmó exactamente ese archivo. No se añadió ni modificó SQL del repo.

## Comportamientos cubiertos

- Claves legacy retiradas/desconocidas e inherited keys (`__proto__`,
  `constructor`, `toString`) no resuelven a un template.
- Releases exactas; Rosa v2/desconocida y fuentes incompatibles no caen a v1/Shared.
- Dos compilaciones/renders concurrentes A/B no mutan fuentes ni cruzan nombres,
  opciones o tokens CSS. Golden snapshots y SHA-256 de assets de Rosa conservados.
- Cruce de proyecto/consentimiento de assets, settings inválidos, capabilities sin
  permiso/payload y stale approval cubiertos por las suites existentes conservadas.
- Rosa: preview autenticado y público con el mismo renderer; assets firmados frente
  a paths públicos opacos; identidad inválida da 404 aunque exista published_config.
  Invalidar A no modifica B. Sin mapa/RSVP cuando faltan datos autorizados.
- CSS real compilado: nodos externos con clases ordinarias hero/welcome/footer no
  adquieren estilos de Rosa y --rosa-paper permanece local al root del template.
- Shared: journeys reales de generación → preview → aprobación → publicación exacta
  para jardín y noche. Basic/Editorial: edición, guardado y publicación existentes.
- Invitados: identidad por token, precedencia, token ajeno/inválido/ausente y fallback
  `?guest=`. Ruta legacy de lista sigue redirigiendo a Proyectos.

Rosa A/B: browser checks a 320/390/768/1440, sin overflow, nombres/headings dentro
del ancho, orden de foco/outline, reduced motion, fonts/media fallback y sin JS.
Las mediciones están en [browser-measurements.json](browser-measurements.json).
Se inspeccionaron las capturas nuevas de 390px: nombre largo completo, ausencia
atómica de bienvenida/regalos/ceremonia en B y composición preservada. No se cambia
el diseño de #297 ni se declara aceptación comercial/fidelidad Astro.

[A, abundante](rosa-a-390.png) · [B, reducido](rosa-b-390.png).
Las capturas históricas de #296 quedan intactas. El E2E ahora escribe sus salidas
en test-results; estas dos se conservan como evidencia de esta refactorización.

## Comprobación de bundles: alcance real

El checker antiguo observaba `/i/[slug]`, que ahora es una redirección sin islas.
Se actualizó para inspeccionar la ruta canónica `/[slug]` y el preview privado.
Este último no importa legacy. El manifiesto público lista 11 módulos legacy
porque sigue sirviendo dos pipelines persistidos; no se presenta eso como una
medición de descarga/bytes por request ni se afirma aislamiento de bundles público
por invitación. La revisión no elimina el soporte que aún tiene consumidores.

## Iteraciones y límites

- RED inicial de registro: 4 fallos reproducidos (Elegante y propiedades heredadas),
  corregidos con retirada y Object.hasOwn.
- Pruebas intermedias detectaron pins obsoletos del tercer template/candidatos del
  inventario y una expectativa incorrecta del nuevo test de nombre/paleta: se
  corrigieron las expectativas contra los contratos reales, sin cambiar el diseño.
- Primera integración: 190 pass / 1 fail por columna analytics de main ausente en
  el stack anterior de Rosa; tras preparar la migración local existente, 191 pass.
- El E2E antiguo de creación quedó obsoleto al redirigir /admin/events a Proyectos;
  botón/acción/schema estaban sin consumidores. Se retiraron y sustituyeron por
  el journey de edición de eventos existentes. El primer test nuevo de Editorial
  buscaba Fecha en el tab de Basic; se corrigió a Reserva. Run final: 12 pass.
- La suite E2E completa del repositorio no se ejecutó; se seleccionaron las cuatro
  suites afectadas. No hay evidencia nueva de CI, Vercel o producción.
- #297 mantiene aceptación visual pendiente. #278 conserva selección comercial,
  persistencia de settings, concurrencia y piloto operativo de Rosa. Esta entrega
  no habilita ese flujo ni retira las referencias legacy halladas.
