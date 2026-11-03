# #321 — Onboarding, contratos de evento y publicación

Diagnóstico del 2026-11-03. Issue #321, epic #319. No implementa correcciones.
Base obtenida con `git fetch origin`: `origin/main`
`feb5abd5f07f41fe1eaf34c725999c5b8cbdc6de`, commit del
2026-11-03T12:10:12-05:00. Rama aislada `codex/321-onboarding-audit`.

## Resultado y grado de certeza

Tres hallazgos P1 reproducidos con funciones reales y datos sintéticos: pérdida
del borrador de texto XV; omisión del enlace corto de Maps; y finalización válida
con un WhatsApp que no puede ejecutarse. No se demostró un P0 ni un incidente en
producción. La pérdida acotada de texto se clasifica P1: afecta una respuesta
opcional, sin evidencia de pérdida masiva ni afectación de identidad/publicación
existente. Repriorizar si se confirma exposición real.

Las cinco caracterizaciones de `reproduce.test.ts` ejecutan captura/validación,
corrección y compilación según el caso. **No ejecutan la acción HTTP, SQL, Storage
ni un navegador**. Los recorridos hasta persistencia y lectura pública que siguen
son trazas estáticas; no se presentan como tres E2E ejecutados. No se consultaron
datos alojados, copiaron credenciales productivas ni aplicaron migraciones.

Se respetan `AGENTS.md`, la skill local `invitation-design` y su adapter Novi,
ADR-0008/0011/0021/0030/0031 y los contratos de `event-onboarding` y
`public-event-onboarding`. ADR-0017 está supersedido por ADR-0021; ADR-0032 aporta
el contrato de settings/CAS, pero su rótulo histórico «no desplegado» no acredita
el estado operativo actual. Se consultó la guía Vitest y `use-server` de Next
16.3.1 instalada; no se cambian rutas ni APIs del framework.

## Contratos y puntos de transformación

Rutas relativas a la raíz; símbolos permiten ubicar evidencia sin depender de
números de línea futuros.

| Etapa / autoridad | Transformación o gate comprobado en código | Evidencia |
| --- | --- | --- |
| Adquisición y selección | `/request` captura intención comercial; no es el wizard privado. El pedido confirmado y grants autorizan el trabajo. | `src/app/request/RequestForm.tsx`; `src/lib/commercial/project-access.ts:loadProjectCommercialAccess`; ADR-0011 |
| Tipo / definición | Registry base + delta boda/XV; cumpleaños y otro usan base. Supersede → capacidades efectivas → contexto de diseño; grafo decide ruta. | `src/lib/onboarding/{types,registry,filter,wizard,graph}.ts` |
| Vista de producción | `productionDefinition` vuelve a agrupar IDs en Datos/Celebración/Contenido; endurece requisitos XV y quita decisiones creativas. No es otra persistencia. | `src/lib/onboarding/production.ts`; `src/app/start/[token]/ProductionOnboardingForm.tsx` |
| Captura / atrás | RHF normaliza vacíos, envía solo campos visibles; valida sección. Solo avanza tras guardar; volver monta datos locales. Reanudar vuelve a leer servidor. | `src/app/request/wizard/SectionScreen.tsx:onSubmit`; `src/lib/onboarding/commit.ts`; ambos formularios de `/start/[token]` |
| Checkpoint | Token activo, rate limit, revisión, contexto comercial y sección autorizada. Sustituye toda la sección, valida forma, vuelve a evaluar alcance. | `src/lib/actions/project-onboarding.ts:108–200`; `replaceSectionAnswers`; `EventFormAnswersSchema` |
| Canonización / proyección | `migrateLegacyOnboardingAnswers` → resolver alcanzabilidad → `answersToEventColumns` + `answersToInvitationConfig`; hidrata identidad. Producción conserva `replaced` fuera de su vista de captura como answers persistidas. | `src/lib/onboarding/correction.ts:buildCorrectedEventState`; `transforms.ts`; `project-onboarding.ts:156–180` |
| Persistencia | RPC v2 bloquea acceso, compara revisión y pertenencia, actualiza answers/columnas/proyección y brief versionado en una transacción. RPC service-only. | `supabase/migrations/20260906213355_add_brief_v3_checkpoint.sql` |
| Finalizar | Relee answers persistidas, valida forma y completitud. Producción usa `validateProductionAnswers`; histórico usa wizard + brief, con readiness especial XV. Completar no publica. | `project-onboarding.ts:203–267`; RPC `complete_project_onboarding` |
| Hechos para runtime | Relee evento, pedido, grants, settings y assets autorizados; vuelve a corregir answers. `RuntimeFacts` distingue present/absent y fuentes explícitas. Brief solo para Shared histórico. | `src/invitations/runtime/actions.ts:resolveProjectRuntimeBuild`; `runtimeFacts.ts` |
| Compilación | Dispatcher de release exacta; input canónico → contenido/capacidades/assets → schema estricto de salida. Transporte solo XV romántico. | `compileRuntimeConfig.ts`; `compiler/canonical.ts`; `src/invitations/templates/*/v1/compile.ts` |
| Frescura / aprobación | Fingerprints separados de facts/settings o brief/entitlements/assets; candidato actual debe igualar draft ignorando únicamente capturedAt. Revisión monotónica para CAS. | `sourceFingerprint.ts`, `lifecycle.ts`, `actions.ts:approveInvitationConfigV1`; migraciones `20261018235940` / `20261019235343` |
| Publicar / leer | Aprobación manual exacta y fresca, copias opacas de media, schema publicado, CAS y compensación si falla commit. Vista filtra evento publicado; loader exige modo, slug y release registrada. | `actions.ts:publishApprovedInvitationConfigV1`; `publishOperation.ts`; `loadInvitationData.ts`; migración `20260925184324_canonical_shared_runtime_public_route.sql` |

`form_answers` conserva respuestas, `project_briefs.content` conserva preferencias;
`invitation_config` y `runtime_draft` son proyecciones. `published_runtime` es un
snapshot: un cambio en fuente invalida draft/aprobación, sin reemplazar la versión
pública anterior. Un fingerprint correcto certifica identidad del candidato,
**no que todos los campos de entrada se hayan representado** (ONB-02/03).

## Tres recorridos representativos

### 1. XV: producción actual e histórico con brief

Producción Rosa/XV romántico: tipo `xv` y diseño contratado →
`ProductionOnboardingForm` → `productionDefinition` → sección normalizada →
`saveProjectOnboardingCheckpoint`/RPC v2 → revisión editable → validación servidor
al finalizar → confirmación de settings → compiler exacto → preview del draft
persistido → aprobar → publicar → loader del snapshot. Las respuestas de texto
simplificado se marcan `have_text/exact` en servidor; música capturada añade
`xvWantsMusic=true`. Esto es distinto del wizard histórico con elecciones de texto.

El histórico monta `ClientOnboardingForm` con `wizardDefinition`, grafo XV, brief
V3 y assets; la opción actual `refine_idea` solicita `xvDedication`. Su guardado
pasa también por la migración de compatibilidad: ONB-01 pierde esa respuesta antes
del RPC. La suite diagnóstica prueba esa transformación. Los otros dos casos
prueban una release XV real, con un control válido para cada payload.

Ceremonia depende de `hasReligiousCeremony=yes`; transporte solo aparece con
contexto `xv-romantico`. La vista de producción exige lugar/dirección/hora cuando
son visibles; el wizard histórico puede avanzar como listo para diseño con hechos
pendientes, deliberadamente. No confundir esa readiness con permiso de publicar.

### 2. Boda y cumpleaños: mismo pipeline, distintos contratos

Boda resuelve delta `coupleNames` que reemplaza `celebrant`, más grafo que bifurca
por `guestCount`. Cumpleaños usa base (`celebrant`, fecha y un lugar), sin vertical
especializada. Ambos pasan por sección → checkpoint → corrección → answers y
proyección → brief V2 si históricos → compilación Shared o pipeline legacy según
`project_mode`, nunca según cuál blob se pueda interpretar.

Los dos controles sintéticos verifican protagonista, mensaje, fecha/lugar y tipo
`wedding`/`birthday` hasta la proyección factual de contenido. No compilan diseño
Shared completo ni prueban publicación de boda/cumpleaños. La bifurcación boda
conserva campos de la ruta alcanzable y elimina la abandonada; no hay dos
formularios persistidos. `celebrant=null` con `coupleNames` es deliberado y está
cubierto por `correction.test.ts`: **no es pérdida de protagonistas**.

`ceremonyInfo ?? celebrationInfo ?? additionalInfo` tiene precedencia explícita en
la proyección legacy; los originales sobreviven en answers. No se reporta como
sobrescritura de la fuente canónica. En Shared, ceremonia de boda en texto libre
no se convierte por inferencia en un segundo momento: solo hay hechos
estructurados para el momento base. No cambiar este contrato dentro de la auditoría.

### 3. Primera Comunión: main frente a #313 / PR #318

En main la release Luz existe, pero `EVENT_TYPES` no admite `first-communion`, el
selector de producción solo fija Rosa/XV y el dispatcher operacional no integra
Luz. El contrato Luz tiene fixtures y `other`; catálogo mantiene
`requestEnabled=false`. Esto es trabajo **ya asignado a #313**, no un nuevo defecto.

PR #318 inspeccionado a SHA `c07ed70fea92f373066397d5de12604e5c7f39bf`
(2026-11-03T14:26:09-05:00): añade definición por evento, tres modos
ceremonia/recepción/ambos, fechas propias, validación condicional y cronología,
proyección hacia Luz, settings/dispatcher y dos migraciones. Conserva lectura de
`other` y la venta cerrada; elimina fotos para Luz. Reutiliza wizard, answers y
lifecycle. Sus E2E/integración/capturas están descritos en el PR y en
`docs/qa/issue-313/README.md` **de esa rama**; no son verificaciones ejecutadas aquí.

El diff de #318 no cambia `migrateLegacyOnboardingAnswers`, el resolver común de
Maps ni la validación de WhatsApp XV. Los tres hallazgos siguientes siguen fuera
de su implementación. La normalización de WhatsApp de Comunión no prueba que se
haya corregido XV. No proponer otro motor ni un issue paralelo para esa vertical.

## Hallazgos reproducidos

### ONB-01 · P1 · Una respuesta actual se elimina como si fuese legacy

**Hecho:** `registry.ts` declara `xvDedication` visible con
`xvTextMode=refine_idea`. `correction.ts:118–150` arma un texto temporal, pero solo
lo copia al nuevo campo si el modo es `have_text`; después elimina
`xvSourceText` y `xvDedication` incondicionalmente. La migración se ejecuta también
sobre respuestas actuales al guardar y al cargar ambos formularios.

**Reproducción:** primer test diagnóstico: sección actual válida → schema →
`buildCorrectedEventState`; conserva `refine_idea` y pierde el texto en TODO el
estado producido. En el flujo histórico la acción entrega ese estado al RPC.
No se ha demostrado la escritura real por HTTP/BD en esta auditoría.

**Impacto:** el cliente puede recibir éxito y ver su idea local durante esa sesión,
pero la fuente para reanudación/producción carece del texto. Afecta wizard XV
histórico y corrección de answers; la vista simplificada de producción no solicita
ese modo. No afirmar que todos los XV actuales están afectados.

**Corrección mínima propuesta:** distinguir documentos actuales de vocabulario
legacy y preservar `xvDedication` mientras su modo sea aplicable; conservar los
otros casos de promoción sin volver a aprobar textos automáticamente. Regresiones:
los tres modos actuales, lectura repetida idempotente y legacy exact/adapt.
No migrar ni reconstruir texto ausente sin una fuente confirmada.

### ONB-02 · P1 · Maps corto se acepta y luego se omite sin error

**Hecho:** `answersSchema.ts:baseFieldSchema` acepta HTTPS para ceremony/reception
Maps; `runtimeFacts.ts:resolveMapsCandidates` lo conserva. En
`compiler/canonical.ts:110–149`, `resolveGoogleMapsLink` solo acepta dominios largos
Google y descarta `maps.app.goo.gl`. `transport.ts:isGoogleMapsUrl` sí admite el
formato corto, creando además dos políticas distintas dentro del mismo evento.

**Reproducción:** segundo test: URL corta sintética (no se resuelve por red) →
validación de captura y corrección correctas → `compileXvRomantico.ok=true`,
momento sin `venue.map`. Con URL larga de control, sí aparece map. Se prueba forma
del link, no existencia del destino. La compilación válida puede seguir el lifecycle;
no se ejecutó una publicación real ni se inspeccionó el botón en navegador.

**Impacto:** el enlace capturado para ubicar la celebración no llega al documento
publicable; la revisión muestra la respuesta, sin avisar de su descarte. El resolver
es compartido por Rosa/Shared, pero el fixture ejecutado es XV romántico.

**Corrección mínima propuesta:** unificar la política explícita de Maps en captura
y salida. Si el schema de release no admite ese formato, rechazarlo en captura con
mensaje accionable o evolucionar el contrato tras revisión; no ampliar silenciosamente
el schema de una release. Probar ceremonia/recepción/transporte, URL larga/corta,
HTTPS ajeno, credenciales y puerto; conservar rechazo de destinos inseguros.

### ONB-03 · P1 · WhatsApp obligatorio puede terminar sin RSVP ejecutable

**Hecho:** `registry.ts` exige `xvRsvpPhone` por capability, pero lo valida como
texto genérico; `validateProductionAnswers` no aplica `normalizeWhatsAppPhone`.
`runtimeFacts.ts` acepta `123` como candidato y `whatsappRsvp.ts:13–18` lo rechaza
por longitud. `resolveCapabilityConfigV1` omite el payload ausente aunque el
servicio esté autorizado, sin error de compilación.

**Reproducción:** tercer test: base con WhatsApp efectivo, `xvRsvpPhone=123` →
schema y completitud sin issues → release XV válida sin `whatsappRsvp`. Control
`+57 300 000 0000` produce el payload normalizado. Usa las mismas funciones de
completitud que el servidor, sin ejecutar `completeProjectOnboarding` ni RPC.

**Impacto:** el usuario puede finalizar un campo obligatorio y el operador aprobar
un candidato sin el canal contratado; el fallo es de integridad/claridad, no de
inyección de URL (la omisión es segura). La preview permite detectarlo visualmente,
pero no hay un error que obligue a corregir el dato.

**Corrección mínima propuesta:** validar números presentes con el normalizador
existente tanto en captura como al finalizar; mantener checkpoints parciales y
compatibilidad de lectura. Cuando el canal efectivo exige contacto y este es
inválido, devolver error accionable antes de aprobar/compilar, sin activar otro
canal ni inferir código de país. Probar vacío, caracteres, longitudes, formateado y
RSVP Novi sin exigir WhatsApp. Coordinar con reglas de #313 sin duplicarlas.

## Fail-closed, versionado y cobertura ausente

- Las capacidades llegan de grants resueltos en servidor; answers no otorgan
  entitlements. Save comprueba sección/visibilidad y complete vuelve a validar.
  Los checkpoints son parciales deliberadamente; el schema permisivo no demuestra
  completitud. Campos escondidos no se vuelven obligatorios por existir en registry.
- La operación de corrección admin usa `validateWizardTree`, mientras producción
  usa su vista endurecida. Es una diferencia comprobada, no un bypass de publicación
  demostrado: el compiler vuelve a exigir hechos mínimos. Falta una matriz de
  corrección → completitud → compiler por modo; no se encontró prueba que cubra esa
  equivalencia de extremo a extremo.
- Definición/grafo admiten verificar versión en `resolveServerOnboardingAnswers`,
  pero el checkpoint tokenizado no envía ni exige esa metadata. Reevalúa registry
  actual con revisión de acceso (concurrencia), no con versión de documento.
  Hipótesis pendiente: un cambio de registry entre sesiones puede reinterpretar
  respuestas antiguas. No se afirma una explotación ni se propone versionar todo
  el sistema sin un caso adicional aprobado. ONB-01 sí demuestra una colisión actual.
- Releases desconocidas fallan cerrado; snapshots se validan con schemas exactos y
  registro. #179 ya registra multi-release futuro. PR #318 conserva documentos Luz
  `other`; el diagnóstico no requiere reescribir snapshots persistidos.
- Freshness: actions unitarias prueban cambio de candidato, CAS y compensación;
  triggers SQL invalidan fuentes en transacción y conservan snapshot. No se ha
  probado concurrencia real de BD/Storage en esta auditoría. Un gate verde unitario
  no demuestra aplicación de esas migraciones en ningún entorno alojado.
- Lecturas de onboarding ignoran algunos errores y los convierten en ausencia;
  **ya cubierto por C02/C12 del PR #327 / #323**. Borrado de comprobantes y limiter:
  **ya cubiertos por #322 / PR #326**. No se duplican como hallazgos nuevos.

| Superficie | Pruebas existentes inspeccionadas | Falta / límite |
| --- | --- | --- |
| Registry, grafo, schema, transform, compatibilidad | `src/lib/onboarding/{registry,graph,answersSchema,transforms,correction,production,wizard}.test.ts` | Nuevas regresiones de ONB-01/02/03; equivalencia corrección/producción |
| Persistencia/permisos | `tests/integration/{event-onboarding,onboarding-branching,private-project-onboarding,production-onboarding,production-settings}.test.ts` | No ejecutadas aquí; no certifican nuestra reproducción por acción tokenizada |
| Compiler/publicación | `src/invitations/runtime/{actions,lifecycle,sourceFingerprint,publishOperation}.test.ts`; tests de compilers por release | No equivalen a E2E ni revisión visual; faltaban las tres cadenas reproducidas |
| XV navegador | `e2e/production-onboarding.spec.ts`, `production-settings.spec.ts`, `shared-runtime-publication.spec.ts` | Incluyen 390/1440, reanudación y publicación según suite; no ejecutadas aquí |
| Accesibilidad | `SectionScreen` enfoca heading y primer error; `private-request-onboarding.spec.ts` prueba teclado de cards | Hay skips históricos; no hay certificación nueva de teclado/móvil ni lector de pantalla |
| Boda/cumpleaños | Controles puros de esta entrega y pruebas de registry/branching | Falta un journey actual por cada tipo desde captura privada hasta snapshot público |
| Comunión | Tests y QA reportados en PR #318 | Evidencia de otra rama, pendiente de integrar; no extrapolar a main |

## Backlog propuesto y deduplicación

El epic #319 pide abrir correcciones **aceptadas**. No hay aceptación individual de
estos hallazgos; no se crean issues ni se publican comentarios externos en esta
entrega. Las siguientes son unidades independientes listas para revisión:

| Orden | Título propuesto / alcance mínimo | Aceptación requerida |
| --- | --- | --- |
| 1 | Preservar `xvDedication` actual en compatibilidad XV | Captura/save/reload/corrección conservan idea; legacy exact/adapt intactos |
| 2 | Alinear Maps capturado con contrato ejecutable | Mismo resultado visible para formatos admitidos; error accionable si no lo son |
| 3 | Validar WhatsApp XV antes de finalizar/compilar | Número inválido bloquea donde se exige; Novi no pide teléfono; válido se normaliza |

#313/#318 conservan propiedad de la vertical Comunión. #310/#312 conservan
Countdown y su frescura. #311 conserva ampliación de transporte Rosa. #324
conserva auditoría de compatibilidad/Kit. #323/#327 conservan errores/DTO/acciones
como deuda de mantenimiento. #325 conserva operación/observabilidad. Ninguno de
los issues abiertos inspeccionados define específicamente las tres correcciones
anteriores. No se reabre la decisión tipo de evento vs template/capabilities.

## Reproducción y validación local

```sh
pnpm install --frozen-lockfile
pnpm exec vitest run --config docs/audits/issue-321/vitest.config.mts
pnpm lint
pnpm typecheck
pnpm test
pnpm build
git diff --check
```

Los fixtures diagnósticos están fuera del include habitual; afirman el defecto
observado, no el comportamiento deseado. Al corregir cada caso deben convertirse
en regresiones negativas junto a su fuente. Solo se simula `server-only`; no se
simulan las funciones de validación/corrección/compiler ejercitadas. No usan red,
Supabase ni datos personales.

Resultados de esta ejecución se registran a continuación. Integración y E2E no
se ejecutan: entrega de diagnóstico sin cambios a runtime/SQL; quedan explícitamente
como cobertura no certificada. El informe no cierra #321 ni acredita producción.

| Comando | Resultado |
| --- | --- |
| `pnpm install --frozen-lockfile` | Correcto, pnpm 11.22.0; lockfile intacto |
| `pnpm exec vitest run --config docs/audits/issue-321/vitest.config.mts` | 1 archivo, 5 pruebas correctas; 551 ms |
| `pnpm lint` | Correcto, 0 errores y 13 advertencias de la base |
| `pnpm typecheck` | Correcto |
| `pnpm test` | 197 archivos, 1.550 pruebas correctas; 12,34 s |
| `pnpm build` | Correcto, compilación, tipos y 22 páginas estáticas; sin variables alojadas |
| `git diff --check` | Correcto |

Vitest habitual emitió la advertencia de configuración ESM/CommonJS ya presente
en `vitest.config.ts`; no impidió las pruebas. La configuración diagnóstica propia
usa `.mts`. No hubo fallos de validación que omitir ni cambios de implementación.

PRs abiertos contrastados: #318 (`c07ed70fea92f373066397d5de12604e5c7f39bf`),
#312 (`ab09996efa8d124379ae47c95989690fd39ffee1`),
#326 (`32cfef4349f79ac43ce404ceed9a40e09368c751`) y
#327 (`829e797b1ccc5b9880a3abe958022f9dfceeded4`). Son referencias del momento de
inspección, no estado futuro ni afirmación de merge. Listado de issues abiertos y
búsqueda adicional Maps/WhatsApp/xvDedication consultados para deduplicar.

Entrega: informe y fixtures diagnósticos para revisión en PR, sin issues
correctivos nuevos ni cierre del issue. El checkout principal conserva sus
cambios previos. El diagnóstico técnico queda disponible para revisar las tres
correcciones antes de crear su backlog aceptado.
