# Exploration: novi-test-safety-net

> Investigación de grounding (solo lectura) para construir la red de seguridad
> ANTES de refactorizar el editor: E2E del flujo crítico (crear evento → editar
> → guardar → publicar → modificar draft → verificar que `/{slug}` público
> permanece intacto) + tests de integración para Server Actions / RLS / Storage.
> Hallazgos verificados contra fuente real, ejecución de la suite y el entorno
> de esta máquina el 2026-08-24. Se distingue **[hecho]** (verificado) de
> **[inferencia]** (con nivel de confianza indicado).

## Current State

### A. Infraestructura de tests hoy

- **[hecho]** Scripts en `package.json`: solo `dev`, `build`, `start`, `lint`,
  `test` (= `vitest run`) y `test:watch`. No hay scripts de e2e, coverage ni db.
  Deps de test: únicamente `vitest ^4.1.11`.
- **[hecho]** `vitest.config.ts` (raíz): `include: src/**/*.test.{ts,tsx}` +
  `tests/**/*.test.ts` (la carpeta `tests/` NO existe), `environment: "node"`,
  `globals: false`, alias `@ → ./src`. Sin `setupFiles`, sin provider de
  coverage. Vitest no carga `.env.local` (no hay plugin dotenv) — irrelevante
  hoy porque todos los tests mockean todo.
- **[hecho]** Suite ejecutada hoy: **36 archivos / 184 tests, todos verdes en
  ~1.6 s** (confirma el dato del init).
- **[hecho]** Áreas cubiertas (~9, más de las "~7" estimadas): validación
  (`validation/invitation`, `validation/service-request`), acciones
  (`actions/events`, `actions/storage`, `actions/service-requests`,
  `actions/service-request-admin`), auth (`authorization`, `login`), clientes
  Supabase (`supabase/server`), slug/storage (`slug`, `storage/paths`,
  `storage/upload`), renderer y compartidos de invitaciones
  (`InvitationRenderer.test.ts`, `useCountdown`, `whatsapp`, `guest`),
  templates (`registry`, `themeVars`), landing (7 archivos .tsx) y páginas
  (`page.test/pr2/pr3/acceptance`, `requests-ui`, `LoginForm`).
- **[hecho]** Los tests `.tsx` NO usan testing-library: usan
  `renderToStaticMarkup` de `react-dom/server` y asertan sobre el string HTML
  (p. ej. `LoginForm.test.tsx` L2-19). Es decir: smoke tests de markup
  estático; **no existe ningún test de interacción/DOM vivo** — por eso
  integration figura como ❌ pese a haber archivos `.tsx`.
- **[hecho]** No hay directorio de utils/fixtures de test; cada archivo define
  sus mocks inline con `vi.hoisted` (patrón establecido en
  `src/lib/actions/events.test.ts` L3-8).
- **[hecho]** Ni `@testing-library/*`, ni `msw`, ni `playwright` están en
  `node_modules`.

### B. Testeabilidad de Server Actions

- **[hecho]** `events.ts` y `storage.ts` obtienen el cliente vía
  `getAuthorizedClient()` (`src/lib/auth/authorization.ts` L13-22), que llama a
  `createClient()` importado a nivel de módulo desde `@/lib/supabase/server`
  (que a su vez usa `cookies()` de Next). El patrón de mock existente es
  `vi.mock("@/lib/supabase/server", () => ({ createClient }))` + objetos cliente
  falsos → **la lógica de las actions es unit-testeable con clientes
  inyectados/simulados, sin DB real** (ya se hace así hoy).
- **[hecho]** Límite de ese patrón: los mocks verifican la *forma* de las
  llamadas (`.update().eq()`), no la semántica SQL/RLS. Todo lo que depende de
  políticas RLS, GoTrue o Storage necesita un Postgres+Auth+Storage reales.
- **[hecho, confirma auditoría previa]** `updateDraftConfig` (events.ts
  L108-117) hace `.update({draft_config}).eq("id", eventId)` y solo revisa
  `error`; **no verifica filas afectadas** → un id inexistente devuelve
  `success: true`. Candidato directo a aserción de integración.
- **[hecho]** `publishEvent` (L130-185): lee `draft_config` de la fila,
  valida con `InvitationConfigSchema` y luego `publishableSchema`
  (event.date + hero.title no vacíos), y hace UN update atómico que fija
  `published_config = draft_config`, `status='published'`,
  `published_at/updated_at`. El gating de UI vive en `editorStore.ts`
  (`hasPublishableChanges`, L31/L65) y el botón corta en `handlePublish`
  (EditorClientWrapper L134-135).
- **[inferencia, confianza alta]** Las actions son puras respecto al cliente
  Supabase (reciben todo por el cliente obtenido): si mañana se quisiera
  inyección explícita bastaría un refactor menor, pero HOY el mock por módulo
  es suficiente y es el patrón de la casa.

### C. Historia local de Supabase

- **[hecho]** Existe `supabase/config.toml` (project_id `novi`, API :54321,
  DB :54322, Postgres major 17, pooler off) y `supabase/migrations/` con **8
  migraciones**, incluida `20260823000002_lock_down_internal_events.sql` que
  define exactamente las políticas que la integración debe asertar:
  - `events`: SELECT a `anon` solo `status='published'`; ALL a `authenticated`
    con `(auth.jwt()->'app_metadata'->>'role') = 'admin'`.
  - Storage bucket `invitation-assets`: insert/update/delete solo a
    authenticated admin; lectura pública (las invitaciones referencian esos
    assets).
- **[hecho]** **No hay seeds** (ni carpeta `supabase/seeds/`). Crear el admin
  requiere pasos manuales: crear usuario y fijarle
  `app_metadata.role = 'admin'` vía API admin (service key) o Dashboard.
  Ningún script del repo lo hace hoy.
- **[hecho]** Entorno de ESTA máquina: Docker 29.7.2 **instalado y daemon
  accesible**; Supabase CLI **2.109.1** en PATH; Node v26.5.0, pnpm 11.22.0.
  → `supabase start` local es viable sin instalar nada.
- **[hecho, riesgo]** `.env.local` apunta a un proyecto **hosteado remoto**
  (URL `https://pfzhaz…supabase.co`, NO localhost) y contiene
  `SUPABASE_SECRET_KEY` (+ legacy `SUPABASE_SERVICE_ROLE_KEY`). Reutilizar ese
  env tal cual para tests escribiría contra producción. Los tests nuevos deben
  usar env propio apuntando a `127.0.0.1:54321` (claves well-known que imprime
  `supabase status -o env`) y validar por código que la URL sea localhost antes
  de cualquier operación destructiva.

### D. Harness E2E y CI

- **[hecho]** **No existe CI**: no hay `.github/workflows/`. Todo lo que se
  construya correrá solo localmente (los push van a PRs locales stacked-to-main
  según README).
- **[hecho]** Playwright requeriría: paquete `@playwright/test` + descarga de
  navegadores (~400 MB primera vez), `playwright.config.ts` con `webServer`
  contra `next dev` o `next build && next start`, y un dir `e2e/` fuera del
  include actual de Vitest (sin colisión). Restricción openspec: agregar deps
  nuevas **debe justificarse técnica­mente en proposal/design** (stack cerrado).
- **[hecho]** El dev server está corriendo en :3000 ahora mismo (HTTP 200).
  `next dev` compila on-demand → timeouts/flakiness en E2E;
  **[inferencia, alta]** `next build && next start` da determinismo a costa de
  ~30-60 s por corrida completa; `reuseExistingServer` mitiga en iteración.
- **[hecho]** Autenticación como admin en tests, dos caminos: (a) login real
  por `/login` tras sembrar el usuario admin en el stack local (lento pero
  ejercita el flujo completo), o (b) inyectar cookies de sesión creadas vía API
  admin (rápido, frágil ante cambios de formato de cookies sb-*).
  **[inferencia, media-alta]** Recomendable (a) para el happy path E2E y (b)
  como helper opcional para suites grandes.
- **[hecho, drift menor]** README menciona `pnpm supabase:gen-types`, script
  que NO existe en package.json (documentación desactualizada; out of scope).

### E. Flujo crítico y dónde vive cada aserción

- **[hecho]** Puntos de la UI: crear evento = `CreateEventButton.tsx`
  (`src/app/(admin)/admin/events/`) → `createEvent`; guardar =
  `handleSave` (mensaje `"Guardado ✓"` + `router.refresh()`); publicar =
  botón gated por `hasPublishableChanges` (deshabilitado hasta cumplir
  `publishableSchema`), mensaje `"¡Publicado ✓!"`; página pública =
  `src/app/[slug]/page.tsx` que consulta SOLO
  `published_config … status='published'` y hace 404 ante drift Zod o template
  desconocido.
- **Reparto propuesto de aserciones:**
  - **E2E (Playwright)** — flujo feliz completo incluida la ISOLACIÓN
    draft/público: tras publicar, editar el draft y recargar `/{slug}`
    debe seguir mostrando el contenido publicado anterior; slug no publicado
    → 404 anónimo; gating del botón Publicar; mensajes de éxito/error.
  - **Integración (Supabase local real, entorno node)** — matriz RLS (anon:
    lee published ✅, lee draft ❌, muta ❌; authenticated sin rol: todo ❌;
    admin: CRUD ✅); `updateDraftConfig` verifica filas (hoy NO lo hace —
    documentar comportamiento actual); atomicidad de publish; Storage: anon
    upload ❌, admin upload ✅ a `invitation-assets`.
  - **Unit (ya existen)** — schemas Zod, store derivado
    (`isDirty`/`hasPublishableChanges`), blocklist de slugs, paths/upload
    helpers. No duplicar aquí lo cubierto.

### F. Hallazgo adicional (más allá del brief)

- **[hecho]** `edit/page.tsx` NO llama a `requireAdmin`: renderiza el editor
  consultando la fila directamente y confía en RLS. Como la policy anon permite
  SELECT de filas `status='published'` (y RLS es row-level, sin control de
  columnas), **un visitante anónimo puede abrir el shell del editor de un
  evento publicado y su consulta devuelve también `draft_config`** (la página
  selecciona esa columna). Las MUTACIONES siguen fallando cerrado
  (`getAuthorizedClient`). **[inferencia, media]** Es un tradeoff MVP
  probablemente aceptado, pero conviene: (1) convertirlo en aserción explícita
  de integración que DOCUMENTE el comportamiento actual, y (2) dejarlo anotado
  para una decisión posterior (column-level security o gate en la página) —
  no resolverlo en este change.
- **[hecho, corrección al mapa de archivos]** El renderer vive en
  `src/invitations/renderer/InvitationRenderer.tsx` (no en
  `src/components/`); el middleware raíz mencionado por la auditoría previa ya
  no existe: es `src/proxy.ts` (convención Next 16) y solo refresca cookies
  (matcher amplio, sin gate de admin).

## Investigation Answers (por punto)

1. **Infra hoy** — §A: Vitest node-only, 184 tests/36 archivos verdes, mocks
   inline `vi.hoisted`, cero interacción DOM, cero coverage/E2E.
2. **Testeabilidad de actions** — §B: mock por módulo de
   `@/lib/supabase/server` (patrón existente); DB real solo necesaria para
   RLS/Storage/semántica SQL.
3. **Supabase local** — §C: CLI 2.109.1 + Docker OK + 8 migraciones listas;
   falta seed/script de admin (crear user + `app_metadata.role='admin'` vía
   service key local) y env separado de `.env.local` (que apunta a remoto).
4. **Harness E2E** — §D: Playwright nuevo (justificar dep), webServer
   recomendado `next build && next start` con `reuseExistingServer`; login real
   por `/login` tras seed; config en raíz + `e2e/`; sin CI hoy (nada corre
   remoto).
5. **Aserciones y reparto** — §E: E2E = flujo crítico + aislamiento
   draft/público + gating; integración = RLS/Storage/filas-afectadas; unit = lo
   ya cubierto.
6. **Capa de integración recomendada** — Approaches abajo: híbrido
   (local-Supabase real para límites + Playwright para flujo; diferir
   testing-library/msw).
7. **Riesgos** — sección Risks.
8. **Alcance IN/OUT** — sección Recommendation.

## Affected Areas (del change futuro)

- `package.json` / `pnpm-lock.yaml` — +`@playwright/test` (+navegadores),
  posiblemente `dotenvx`/dotenv para env de integración (justificar dep).
- `playwright.config.ts` (NUEVO, raíz) + `e2e/**` (NUEVO) — specs del flujo
  crítico.
- `src/**/*.integration.test.ts` (NUEVOS) o `tests/integration/**` — suite
  contra stack local; ajustar `include` de vitest o proyecto aparte.
- `scripts/seed-admin.*` o similar (NUEVO) — crea usuario admin local vía API
  admin (idempotente).
- `.env.e2e` / `.env.integration.example` (NUEVOS, gitignored el primero) +
  guard "localhost-only" antes de ops destructivas.
- Posibles `data-testid` mínimos en `EditorClientWrapper.tsx` /
  `CreateEventButton.tsx` (deltas pequeños de source, decidir en design vs
  selectores por rol/texto).
- NO tocar: `openspec/changes/novi-private-first-request-funnel/` (fuera de
  alcance).

## Approaches

1. **Híbrido: Supabase-local-real para límites + Playwright para el flujo
   (recomendado)**
   - Pros: única forma de asertar RLS/Storage/semántica SQL real (el objetivo
     declarado del change); el E2E protege exactamente el refactor venidero;
     reusa migraciones existentes (`supabase db reset` las aplica); sin jsdom.
   - Cons: dos dependencias nuevas que hay que justificar; costo de arranque
     (imágenes docker primera vez, build de Next); necesita seed de admin y
     disciplina de env.
   - Effort: Medium
2. **Solo @testing-library/react + msw** — subir la capa actual a tests de
   interacción mockeando server actions/red.
   - Pros: rápido, sin docker; útil para el refactor del monolito (contratos de
     componentes).
   - Cons: **no cubre nada de RLS/Storage/DB** (msw intercepta fetch del
     cliente, no políticas); las actions fluyen por módulos "use server"
     mockeables igual que hoy, así que testing-library añadiría interacción de
     UI pero ninguna garantía de los límites que este change promete; jsdom +
     zustand + transitions = superficie de flakiness nueva.
   - Effort: Low-Medium (pero no resuelve el objetivo)
3. **Todo E2E (sin capa de integración)** — meter RLS/matrix dentro del E2E
   contra stack local.
   - Pros: un solo harness.
   - Cons: aserciones de política enterradas en flows lentos y frágiles; mal
     diagnóstico (falla el flow, no la policy); ciclo lento.
   - Effort: Medium-High a largo plazo

## Recommendation

Approach 1 (híbrido), secuenciado ANTES del refactor del editor. Alcance:

- **IN:** Playwright (config + webServer prod-mode) y suite del flujo crítico
  con aislamiento draft/público y gating de publicación; harness de integración
  contra `supabase start` local (matriz RLS events + policies de Storage +
  verificación de filas de `updateDraftConfig` + atomicidad de publish);
  script idempotente de seed admin; env dedicado localhost con guard;
  documentación breve en README de cómo correr todo.
- **OUT (diferir):** @testing-library/react + msw (van mejor al change del
  refactor del editor, donde los contratos de componentes se van a mover);
  visual regression; `@vitest/coverage-v8` y umbrales; workflows de CI;
  multi-template E2E exhaustivo (un smoke por template basta); automatización
  de GC de storage; arreglar la verificación de filas de `updateDraftConfig`
  (este change la TESTEA y documenta; el fix, si se quiere, es otro change).
- **Cadena sugerida (tasks decide, strategy=ask-always):** PR1 infra (deps,
  configs, seed, 1 smoke E2E verde) → PR2 E2E flujo crítico completo → PR3
  suite de integración RLS/Storage. Cada slice con inicio/fin claros y rollback
  trivial (borrar archivos nuevos).

## Footprint Estimate (vs presupuesto de 400 líneas)

| Ítem | Est. líneas |
|---|---|
| PR1: playwright.config + e2e smoke + seed script + env example | +220-320 |
| PR2: specs E2E flujo crítico (helpers auth + 4-6 scenarios) | +250-380 |
| PR3: integración RLS/Storage (~5-8 archivos) + ajustes vitest include | +280-420 |
| Lockfile por deps nuevas | +decenas-centenas (ruido de diff; avisar en tasks) |

En total excede 400 → cadena encadenada obligatoria (coincide con la estrategia
stacked-to-main ya elegida).

## Constraints & Risks

1. **Env mixto remote/local (ALTO si se ignora):** `.env.local` apunta al
   proyecto hosteado con service keys. Un test que lea ese file podría leer o
   escribir producción. Mitigación dura: env propio + assert
   `SUPABASE_URL incluye 127.0.0.1` antes de cualquier write.
2. **Flakiness E2E (MEDIO):** compilación on-demand de `next dev`, timing de
   `router.refresh()` y toasts autodestructivos (setTimeout 2-4 s en
   EditorClientWrapper) → preferir servidor de producción, esperas por
   texto/rol estables y retries 1-2.
3. **Mantenimiento durante el refactor (MEDIO):** el monolito de 677 líneas va
   a cambiar selectores. Mitigación: anclar E2E a roles/textos visibles o a
   pocos `data-testid` estables declarados como contrato de test; aceptar churn
   controlado en el refactor.
4. **Costo runtime (BAJO-MEDIO):** primera descarga de imágenes docker +
   navegadores (~GB, una vez); arranques posteriores rápidos; suite E2E en
   minutos, integración en segundos-tens.
5. **Restricción de stack (PROCESO):** agregar Playwright/dotenv exige
   justificación técnica explícita en proposal/design (regla openspec del
   init); hacerlo ahí, no como hecho consumado.
6. **Comportamiento a documentar, no "arreglar":** anon puede VER el editor de
   eventos publicados y recibir `draft_config` en esa consulta (RLS row-level).
   La suite debe fijar el comportamiento actual como caracterización; cambiarlo
   queda fuera de alcance.

## Open Questions for Proposal Phase

1. ¿`data-testid` en el editor (delta mínimo de source) o solo selectores por
   rol/texto? (recomiendo roles/textos + máximo 2-3 testids).
2. ¿Seed admin como script Node (`tsx`) o SQL+RPC? (recomiendo script Node con
   `auth.admin.createUser`, idempotente).
3. ¿Los tests de integración viven como segundo `project` de Vitest o carpeta
   `tests/integration` con include propio y comando `test:integration`
   separado? (recomiendo comando separado para no exigir docker en `pnpm test`).
4. ¿Confirmar 3 PRs encadenados o condensar a 2?

## Ready for Proposal

Yes — los ocho puntos están resueltos contra fuente real y entorno ejecutado.
El orquestador debería decirle al usuario: la red de seguridad es plenamente
construible con el stack local ya presente (Docker + CLI ok, migraciones
listas); requiere aprobar 1-2 dependencias nuevas (Playwright, quizá dotenv)
con su justificación; se entregará como cadena de 2-3 PRs; y la suite además
caracterizará dos hallazgos existentes (filas-afectadas sin verificar en
`updateDraftConfig` y exposición row-level de `draft_config` a anónimos en
eventos publicados) sin corregirlos en este change.
