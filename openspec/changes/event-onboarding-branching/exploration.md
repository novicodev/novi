# Exploración — event-onboarding-branching

**Change**: `event-onboarding-branching`
**Proyecto**: `novi` — `/home/emflocar/novi`
**Base inspeccionada**: `main` en `30f5b71` (event-onboarding archivado y specs canónicas sincronizadas)
**Artifact store**: OpenSpec; réplica Engram `sdd/event-onboarding-branching/explore`

## Exploración ejecutiva

El onboarding actual ya es declarativo para el **contenido de cada pantalla** y
adapta campos por tipo de evento y capacidades del paquete, pero el recorrido es
lineal: cuatro pasos fijos y solo existe branching de campos (delta de `boda` y
filtro de capabilities), no branching de flujo. No hay un grafo de preguntas,
predicados, rutas alternativas, re-join, navegación condicional ni persistencia
de la ruta elegida.

La extensión de menor riesgo es conservar `EventFormDefinition` y añadir una
capa declarativa de **decisiones de navegación**: nodos/pantallas estables,
edges con condiciones sobre answers normalizadas, y un evaluador puro que
resuelva la ruta visible. El árbol `form_answers` seguirá siendo el contrato
canónico; el branching solo decide qué preguntar y nunca debe convertir campos
ocultos en datos requeridos. Conviene introducirlo primero como un subconjunto
acotado (predicados sobre respuestas ya capturadas, rutas acíclicas y join
determinista), manteniendo un fallback exacto al wizard lineal actual.

## Current State

### Capacidad actual de branching

- `src/lib/onboarding/types.ts` define `EventFormDefinition` como una lista
  ordenada de `sections`; `FormField` tiene `capability`, `mapsTo` y `replaces`,
  pero no expresa dependencias entre preguntas, condiciones ni transiciones.
- `src/lib/onboarding/registry.ts` compone una definición base con deltas por
  tipo mediante `mergeFormDefinitions`; `boda` añade `coupleNames` y
  `ceremonyInfo`. Esto es branching de **vocabulario**, no de recorrido.
- `src/lib/onboarding/filter.ts` hace branching de **visibilidad por paquete**:
  `filterFormDefinition` elimina campos gateados; `dropSupersededFields`
  reemplaza `celebrant` por `coupleNames`. `pickVisibleAnswers` evita que los
  campos ocultos entren a `form_answers`.
- `src/lib/onboarding/wizard.ts` fija `TYPE_CARDS`, `WIZARD_STEPS` y una
  máquina lineal indexada (`advance`/`back` en `WizardShell`).
  `validateWizardTree` valida solo las secciones que resultan visibles para el
  tipo y capabilities; no valida una ruta ni detecta respuestas stale de una
  rama abandonada.
- `src/app/request/wizard/WizardShell.tsx` monta siempre
  `Tipo de evento → Tu evento → Información → Revisar`. `SectionScreen` recibe
  un `sectionId` fijo (`event` o `content`); no existe un resolver de siguiente
  pantalla.
- `src/stores/wizardStore.ts` guarda un único `answers` plano, además de tipo,
  cliente, paquete y plantilla. El merge de answers preserva back-navigation,
  pero no guarda `visited`, `activePath`, versión de definición ni respuestas
  por rama.
- `src/lib/onboarding/answersSchema.ts` construye el super-set de campos del
  registro. Su forma permisiva es adecuada para respuestas omitidas por
  capabilities, pero todavía no distingue `not_visited`, `skipped` y `cleared`.
- `src/lib/validation/project.ts` y `src/lib/actions/events.ts` ya tienen una
  frontera server-side sólida: `EventFormAnswersSchema`, requeridos re-ejecutados,
  canonicalización de campos superseded, transforms puras, `InvitationConfig`
  derivada y RPC v2.
- `events.form_answers` (migración
  `supabase/migrations/20260829000017_events_form_answers.sql`) persiste el
  árbol normalizado, privado y sin schema de ruta. Esto permite agregar metadata
  compatible, pero RLS y la semántica de canonicalización no deben relajarse.
- La UX actual usa componentes shadcn en
  `src/app/request/wizard/AnswerField.tsx` y layouts `FieldGroup`/`Field`; no
  hay transiciones Motion en el wizard. Las guías cargadas exigen que una futura
  animación use `motion/react`, transforms/opacity y `useReducedMotion`.

### Artifacts y contratos relacionados revisados

- `openspec/changes/archive/2026-08-30-event-onboarding/explore.md` — identificó
  registry base+deltas, filtro de capabilities, `form_answers`, wizard por
  secciones y los riesgos de compatibilidad.
- `openspec/changes/archive/2026-08-30-event-onboarding/proposal.md` — fijó
  `form_answers` como canonical, form ≠ editor, `RequestForm` congelado y
  slices anteriores.
- `openspec/changes/archive/2026-08-30-event-onboarding/design.md` — fijó
  ownership A/B/C, transforms unidireccionales, required por UX y fallback de
  drafts antiguos.
- `openspec/specs/event-management/spec.md`,
  `openspec/specs/commercial-hierarchy/spec.md` y
  `openspec/specs/package-catalog/spec.md` — contratos de blobs, RPC, RLS,
  catálogo y capabilities que branching debe preservar.
- `docs/adr/0008-canonical-event-info-capture.md` y
  `features/invitations/README.md` — invariantes de captura canónica, wizard y
  separación del editor.
- Tests existentes: `src/lib/onboarding/{registry,filter,wizard,answersSchema,transforms}.test.ts`,
  `src/stores/wizardStore.test.ts`,
  `src/app/request/wizard/wizard-screens.test.tsx`,
  `tests/integration/event-onboarding.test.ts` y
  `e2e/create-project-draft.spec.ts`.

## Affected Areas

- `src/lib/onboarding/types.ts` — vocabulario declarativo para nodos, edges,
  condiciones, política de limpieza y versión de definición.
- `src/lib/onboarding/registry.ts` — registro/base+deltas; debe seguir siendo
  source of truth y producir una definición lineal válida como fallback.
- `src/lib/onboarding/filter.ts` — composición ordenada de supersede,
  capabilities y ruta; debe conservar `pickVisibleAnswers`.
- `src/lib/onboarding/wizard.ts` — evaluator puro de ruta, navegación atrás,
  resolución de pantalla siguiente/anterior y validación de ruta.
- `src/lib/onboarding/answersSchema.ts` y `transforms.ts` — validar solo
  preguntas alcanzadas/visibles y mantener transforms/ownership sin cambios
  semánticos.
- `src/stores/wizardStore.ts` — estado efímero de ruta (active node, history o
  equivalente) y limpieza determinista al cambiar una respuesta decisiva.
- `src/app/request/wizard/WizardShell.tsx`, `SectionScreen.tsx`,
  `ReviewScreen.tsx` — reemplazar índice fijo por navegación resuelta; conservar
  anchors, submit, package/template selection y fallback lineal.
- `src/app/request/wizard/AnswerField.tsx` y `src/components/ui/*` — reutilizar
  primitives existentes; solo agregar UI si una decisión necesita una elección
  declarada nueva.
- `src/lib/validation/project.ts`, `src/lib/actions/events.ts` — revisar la
  frontera para que un caller no pueda declarar una ruta o saltarse requeridos;
  el servidor debe derivar/validar desde answers y definición confiable.
- `src/lib/onboarding/correction.ts` y
  `src/app/(admin)/admin/events/[id]/edit/ProjectEventCorrection.tsx` — decidir
  si la corrección admin reevalúa ramas con la misma definición o permanece
  lineal en el primer slice.
- `e2e/create-project-draft.spec.ts`, tests unitarios e integración — cubrir
  caminos, back-navigation, cambio de respuesta, stale answers, submit y RLS.
- `openspec/specs/event-onboarding/`, `openspec/specs/public-event-onboarding/`
  (si se crean o se actualizan deltas), ADR-0008 y
  `features/invitations/README.md` — documentación de la semántica de ruta.

## Modelo declarativo propuesto

Mantener `FormField`/`FormSection` para preguntas y añadir una capa explícita,
por ejemplo:

```ts
type BranchCondition =
  | { field: string; equals: string | boolean }
  | { field: string; in: Array<string | boolean> }
  | { all: BranchCondition[] }
  | { any: BranchCondition[] };

type FormStep = FormSection & {
  next?: string | { when: BranchCondition; goTo: string }[];
};

type EventFormDefinition = {
  id: string;
  version: number;
  sections: FormStep[];
  start: string;
};
```

Esto es solo un sketch: el contrato final debe definir si `next` vive en el
nodo, en una tabla de transiciones separada o como `edges`. Reglas necesarias:

1. IDs de nodos y fields son estables y namespaced; no usar labels como claves.
2. Condiciones solo leen answers normalizadas y comparan tipos explícitos; no
   ejecutan funciones, expresiones arbitrarias ni código del cliente.
3. La definición debe comprobarse al cargar/testear: start existente, destinos
   existentes, sin ciclos no permitidos, orden de prioridades inequívoco y
   terminal `revisar` alcanzable.
4. El evaluator puro devuelve `visiblePath`, `current`, `next`, `previous` y
   `reachableFieldIds`; no muta el store ni persiste.
5. Al cambiar una respuesta decisiva, se recalcula la ruta desde `start`; los
   answers de una rama que deja de ser alcanzable se eliminan o se marcan fuera
   de la submission según una política única. Recomendación inicial: no
   enviarlos y limpiar solo los campos de esa rama, preservando el resto.
6. Los campos required son required **solo si su nodo es alcanzable**. El
   servidor repite la resolución con la definición registrada; nunca confía en
   `activePath` enviado por el navegador.
7. `type`, package capabilities y supersede se resuelven antes del branching:
   `getDefinition → dropSuperseded → filterCapabilities → resolvePath`.
8. La persistencia sigue siendo `form_answers` flat y canonical. Metadata de
   ruta (`definition_id/version`, si se necesita auditoría) debe ser aditiva y
   separada de las respuestas o claramente reservada, sin convertir
   `invitation_config` en fuente de intake.

## UX de onboarding progresivo

- Una pantalla debe representar una intención; la pregunta decisiva debe tener
  copy que explique por qué aparecen las siguientes preguntas.
- Mostrar progreso por hitos/labels, no por un número total que cambia según la
  ruta. El contrato existente “Tipo de evento / Tu evento / Información /
  Revisar” debe seguir funcionando en la ruta sin branching.
- Al aparecer una rama, usar una transición corta de `opacity`/`transform`;
  evitar animar `height`, `width` o márgenes. Implementar con `motion/react`
  solo en un componente cliente y respetar `useReducedMotion`; el contenido y
  submit deben funcionar sin animación.
- `Volver` debe usar historial de nodos visitados, no simplemente el índice
  anterior. Si el usuario modifica una respuesta decisiva, avisar o limpiar
  las respuestas incompatibles de forma visible y reversible dentro de la
  sesión.
- El resumen debe mostrar solo respuestas alcanzables y debe permitir volver a
  la pantalla origen. Nunca presentar como confirmado un campo que fue
  descartado por la nueva ruta.
- Usar los componentes existentes (`Field`, `FieldGroup`, `Alert`, `Progress`,
  `Button`, `Card`/`ToggleGroup` según necesidad) y tokens semánticos shadcn;
  no introducir markup de formulario paralelo.
- Mantener `RequestForm` como funnel separado hasta una decisión de producto;
  branching no debe mezclar asesoría con el wizard.

## Requisitos funcionales identificados

- **F1 — Definición**: el sistema MUST representar pasos, condiciones,
  destinos, start y terminales de forma declarativa y versionable.
- **F2 — Resolución**: dada una definición, tipo, capabilities y answers, el
  evaluator MUST producir una única ruta determinista o un error de definición
  seguro; MUST NOT ejecutar código arbitrario.
- **F3 — Visibilidad**: solo deben renderizarse campos de nodos alcanzables y
  permitidos por capabilities/supersede; los demás MUST quedar fuera de
  `form_answers` enviado.
- **F4 — Validación**: required y schema MUST aplicarse a la ruta alcanzable;
  el servidor MUST re-resolverla antes de RPC y no confiar en la ruta del
  cliente.
- **F5 — Navegación**: back/forward MUST preservar answers válidos; al cambiar
  un branch key el sistema MUST invalidar o limpiar determinísticamente la
  rama abandonada.
- **F6 — Compatibilidad**: definiciones sin edges MUST comportarse como el
  wizard actual; los IDs/testids/copy existentes del camino lineal MUST
  permanecer estables.
- **F7 — Revisión**: el resumen MUST reflejar la ruta efectivamente recorrida y
  el admin correction flow MUST tener una política explícita para respuestas
  fuera de ruta.
- **F8 — Persistencia**: el submit MUST continuar usando
  `createProjectDraft`/RPC v2, `form_answers` canonical, transforms server-side,
  `invitation_config` derivada y las guardas actuales.

## Requisitos no funcionales

- **NF1 Seguridad**: `form_answers` sigue sin grant a anon; no se aceptan desde
  el cliente definiciones, predicados o transforms que puedan alterar el
  contrato server-side.
- **NF2 Determinismo**: misma definición/version + answers + capabilities debe
  producir la misma ruta, answers normalizados y resultado de validación.
- **NF3 Evolución**: una nueva rama debe requerir cambios de definición/tests,
  no una migración por cada pregunta; cambios incompatibles deben versionarse
  y tener estrategia para drafts existentes.
- **NF4 Rendimiento**: resolver ruta y filtrar campos debe ser puro y barato;
  no introducir fetch por transición ni waterfalls por pantalla.
- **NF5 Accesibilidad**: teclado, foco, `aria-invalid`, errores de Field y
  navegación no pueden depender de Motion; reduced motion debe eliminar
  transiciones.
- **NF6 Compatibilidad operativa**: no agregar dependencias sin justificación;
  el baseline usa Next 16/React 19/Zustand/RHF/Zod, `pnpm test`, integración y
  Playwright.
- **NF7 Revisión**: con `review_budget_lines=400` y `chain_strategy=stacked-to-main`,
  la implementación debe dividirse en slices autónomos y el forecast debe
  declarar explícitamente el riesgo de líneas.

## Approaches

1. **Grafo declarativo de pasos y edges (recomendado)** — `EventFormDefinition`
   conserva sections/fields y añade nodos/transiciones evaluables por un núcleo
   puro.
   - Pros: representa branching real, es testeable sin DOM, conserva form ≠
     editor, permite fallback lineal y crece sin JSX condicional.
   - Contras: requiere validación de grafos, limpieza de respuestas y decisiones
     de UX para historial/re-join.
   - Effort: Medium/High.

2. **Condiciones inline en `FormField` + lista lineal** — añadir `showWhen` y
   saltar sections según respuestas sin modelar edges.
   - Pros: menor cambio inicial; aprovecha `filterFormDefinition`.
   - Contras: no expresa destinos alternativos ni back-navigation fiable;
     produce una máquina implícita difícil de validar y termina en condicionales
     dispersos.
   - Effort: Medium; deuda alta.

3. **Motor externo/DSL general de formularios** — introducir una librería o
   runtime de expresiones para workflows.
   - Pros: features de branching y editor visual potencialmente amplias.
   - Contras: dependencia fuera del stack aprobado, superficie de seguridad,
     migración de respuestas y mayor coste de aprendizaje/review.
   - Effort: High; no recomendado para este change.

4. **Branching solo por tipo/capability** — ampliar deltas y capabilities sin
   respuestas condicionales.
   - Pros: casi cero riesgo técnico.
   - Contras: no resuelve onboarding progresivo basado en lo que la persona
     responde; perpetúa el wizard lineal.
   - Effort: Low; insuficiente como solución final.

## Recommendation

Elegir el enfoque 1 con un **MVP de grafo acíclico y pequeño**:

1. Extraer la navegación actual a funciones puras y cubrirla primero con la
   definición lineal equivalente.
2. Añadir condiciones primitivas (`equals`, `in`, `all`, `any`) y edges
   ordenados; posponer operadores complejos, expresiones y edición de
   definiciones por usuarios.
3. Mantener `form_answers` plano y ampliar solo el contrato de definición; no
   añadir una migración DB para cada branch. Si se necesita auditoría, guardar
   un `definition_version`/`visited_nodes` explícito solo tras confirmar el
   requisito.
4. Resolver en cliente para UX y repetir en server para confianza. El server
   debe rechazar un answer que no pertenece a la definición o a la ruta
   alcanzable, salvo una política de compatibilidad explícita para drafts viejos.
5. Entregar en slices stacked-to-main: (a) núcleo/types/validator/evaluator y
   tests; (b) integración del store y shell/UX; (c) contratos server/admin y
   e2e. Cada slice debe mantenerse bajo 400 líneas o pedir la decisión de
   tamaño antes de apply.

## Compatibilidad y alcance incremental

### Debe preservarse

- `events.form_answers` privado y canonical; `invitation_config` continúa siendo
  proyección derivada y `RequestForm` continúa congelado.
- `createProjectDraft`, RPC v2, honeypot, idempotency key, rate limit, local
  stack guard, template/capability catalog y RLS.
- Fallback para drafts pre-branching: answers ausentes/old version no deben
  romper corrección admin ni publicación; deben degradar a la definición
  lineal/default documentada.
- Camino actual y anchors de `e2e/create-project-draft.spec.ts`: `type-card-*`,
  `package-select`, `template-select`, `draft-success`, `draft-slug` y
  `draft-link`.

### Propuesta de slices

- **Slice 1 (fundación)**: tipos de graph/condition, validator, evaluator puro,
  definición lineal de compatibilidad, política de stale answers y tests
  unitarios. Sin cambios de DB/UI.
- **Slice 2 (wizard)**: historial/path en `wizardStore`, resolver en
  `WizardShell`, render de pantallas alcanzables, summary y navegación; tests
  de render/accessibility y e2e de al menos una rama + rejoin.
- **Slice 3 (contrato server/admin)**: repetir resolución/validación en action,
  definir metadata/version para submissions si hace falta, corrección admin y
  integración/RLS. Mantener cambios DB aditivos y justificados.
- **Fuera del primer incremento**: motor de expresiones, branching editable por
  negocio desde DB, uploads/recursos C, visuales D, rediseño del editor y
  unificación de `RequestForm`.

## Risks

- **R1 — Respuestas stale de una rama abandonada (alto)**: pueden reaparecer en
  el resumen, alterar transforms o conservar datos que el usuario ya descartó.
  Mitigar con reachable IDs, limpieza determinista y tests de cambio de branch.
- **R2 — Required server/client divergentes (alto)**: cliente puede omitir un
  nodo o un atacante enviar answers de una ruta no alcanzable. Mitigar con
  evaluator/validator compartido y re-evaluación server-side.
- **R3 — Complejidad accidental del grafo (medio/alto)**: ciclos, edges
  ambiguos, dead ends y re-joins pueden crear wizard bloqueado. Validar la
  definición en tests/build y limitar el MVP a DAG + prioridad explícita.
- **R4 — Pérdida de datos en back-navigation (medio)**: historial de nodos no
  equivale a índice; el store actual solo hace merge. Añadir tests de ida,
  vuelta, cambio de decisión y rehidratación.
- **R5 — Cambio de definición con drafts existentes (medio)**: una versión
  nueva puede hacer ilegibles answers antiguas. Versionar definición o definir
  fallback/normalización antes de desplegar.
- **R6 — Ruptura del contrato e2e/copy (medio)**: la ruta condicionada puede
  eliminar labels o testids existentes. Mantener el camino lineal byte/anchor
  compatible y actualizar e2e solo para nuevas rutas.
- **R7 — Seguridad de un DSL demasiado potente (alto)**: expresiones evaluadas
  desde DB/cliente serían una superficie de ejecución. Usar unión cerrada de
  predicados, sin `eval`, funciones ni URLs/código.
- **R8 — Alcance/review >400 líneas (alto)**: graph + UI + server + admin puede
  exceder el presupuesto. Aplicar slices stacked-to-main y detenerse para
  decisión `ask-always` si una slice supera el forecast.
- **R9 — Motion/shadcn añadido como ruido (bajo/medio)**: una animación puede
  afectar foco, reduced motion o layout. Hacer UX funcional sin Motion primero;
  animar solo opacity/transform y reutilizar primitivas existentes.

## Open Questions

1. ¿El branching debe ser solo navegación condicional dentro de un onboarding,
   o también soportar repetir bloques/múltiples eventos? Se recomienda limitarlo
   a un evento y DAG en este change.
2. ¿La respuesta decisiva debe limpiarse al cambiar de opción, o conservarse
   como historial/auditoría? La recomendación UX es limpiar de la submission y
   dejar una confirmación visible; la decisión de auditoría podría exigir
   metadata separada.
3. ¿Se necesita persistir `definition_id/version`, `visited_nodes` o solo el
   árbol final? Hoy `form_answers` es suficiente para producción; versionar es
   preferible si habrá reanudación o análisis de funnel.
4. ¿El usuario puede volver a cambiar el tipo de evento después de empezar?
   Debe definirse una política de reset/migración de answers, especialmente para
   `boda` (`coupleNames` reemplaza `celebrant`).
5. ¿Los package capabilities se evalúan antes o durante la ruta? Recomendación:
   antes del evaluator; cambiar paquete en Revisar debe re-resolver y nunca
   hacer required un campo previamente oculto.
6. ¿El panel admin debe mostrar la ruta que el cliente recorrió, todas las
   preguntas posibles o solo answers persistidos? Debe acordarse antes del
   Slice 3; la corrección debe usar la misma definición/version.
7. ¿Qué significa una condición sobre una respuesta ausente: `false`, `unknown`
   o error? Recomendación: `unknown` no satisface ninguna rama positiva y la
   definición debe proveer un destino default.
8. ¿Se requiere analytics de abandono por branch? No existe infraestructura de
   analytics en el alcance actual; dejarlo fuera salvo decisión explícita.

## Ready for Proposal

**Sí, con decisiones de producto pendientes no bloqueantes para la fundación.**
El proposal debe confirmar el alcance del grafo (DAG, sin loops/repeat), la
política de stale answers y versionado, y si la corrección admin entra en el
primer cambio. La recomendación técnica es iniciar por el evaluator puro y el
fallback lineal; no modificar el modelo de blobs ni introducir un motor externo.
