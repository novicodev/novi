# Templates de invitación de Novi

Novi publica diseños React reutilizables por release exacta. El template compone
la invitación; el runtime controla datos autorizados, validación y publicación.

```text
src/invitations/
  templates/
    defineTemplate.ts     # contrato TemplateDefinition / TemplateBuild
    registry.ts           # única enumeración de versiones (seguro para cliente)
    builders.ts           # compiladores server-only, exhaustivos por tipos
    rosa-ceremonial/v1/
      components/Countdown.tsx
      Invitation.tsx + Invitation.module.css
      manifest.ts + schema.ts
      compile.ts + project.ts
      definition.ts + build.ts
      fixtures.ts + pruebas
    shared-runtime/v1/
      Invitation.tsx + shared-runtime.css
      compile.ts + definition.ts + build.ts
      fixtures.ts + pruebas
  kit/
    primitives/           # vistas funcionales existentes; layout del template
    countdown/           # un solo hook y cálculo temporal
    guest/               # contexto, formato y sanitización
    rsvp/ + music/       # comportamiento común
    motion/              # mejora progresiva con reduced motion
    scenes/              # motor de scroll, datos de XV y respuesta por WhatsApp de los diseños por escenas
    assets/              # helpers de media
  runtime/
    registry.ts          # fachada de compatibilidad sobre templates/registry.ts
    compiler/canonical.ts # facts, contenido, capabilities y media autorizada
    compileRuntimeConfig.ts + authoredConfig.ts + renderRuntimeConfig.ts
    lifecycle.ts + actions.ts
    publishOperation.ts + publishAssets.ts + publicAssets.ts
    loadInvitationData.ts + InvitationRuntime.tsx
    ...                  # contratos/resolución Shared conservados
  legacy/
    InvitationRenderer.tsx
    templates/           # Basic y Editorial con consumidores comprobados
  library/catalog.ts     # inventario, nunca otro registro de releases
```

No se crea un nivel de carpetas por concepto si no mejora el código existente.
Las vistas exclusivas, animaciones y decoraciones con un solo consumidor quedan
locales. Una extracción al Kit requiere reutilización comprobada. No se crean
props por cliente, plugins, layouts arbitrarios ni generación de JSX/CSS.

## Recorrido de producción

Fuentes canónicas y assets consentidos → selección confiable de release →
compiler de ese template → schema estricto → runtime_draft → preview autenticado
→ aprobación del artefacto/fingerprint → publicación compensada de assets opacos
→ published_runtime → vista pública → loader validado → project → renderer.

**Producción simplificada (piloto Rosa, ADR 0035 / #365):** fuentes → compiler →
`saveInvitationDraft` guarda `runtime_draft` con CAS y devuelve `runtime_revision`
→ preview de esa revisión → `publishInvitationDraft(projectId, revision)`
revalida pago y pedido y publica solo si la revisión sigue vigente y no está
obsoleta (`src/invitations/production/actions.ts`). Las demás releases siguen el
flujo con aprobación por fingerprint.

El runtime comprueba project scope, permisos, entitlements/payloads, release y
frescura. Editar, generar o guardar no cambia el snapshot público. No hay fallback a
legacy ni a otra versión cuando falla la validación.

**Estado operativo:** #278 / PR #299 conecta Rosa a la selección comercial y
persistencia revisionada del workspace. El draft no es una fuente editable.
La aceptación visual humana de Rosa y el piloto en el entorno objetivo siguen
pendientes; la evidencia técnica local se registra por separado.

## Crear un nuevo template

1. Acordar el diseño reutilizable, contrato de hechos, opciones y capacidades.
   Seguir la skill local de invitaciones; no copiar identidad/assets de un cliente.
2. Crear `<id>/v1/Invitation.tsx` y `Invitation.module.css`, con composición local,
   omisión atómica de bloques opcionales y responsive. Usar hooks/primitives del
   Kit cuando encajen; conservar una vista local cuando impongan otro diseño.
3. Añadir `manifest.ts` serializable: identidad, presets, defaults, capacidades
   realmente ejecutables y referencias locales de assets. No importar compiler ni
   código server-only desde metadata. No duplicar hechos en ese manifest.
4. Definir `schema.ts` estricto para settings, draft y publicado. No aceptar CSS,
   JSX, URLs privadas, paths configurables o claves desconocidas. Fijar release
   y distinguir referencias privadas por assetId de paths públicos opacos.
5. Implementar `compile.ts` server-only con `CanonicalRuntimeInput` y los helpers
   comunes. Validar settings propios, intersectar capacidades admitidas con
   entitlement + payload, y producir provenance/fingerprints. No importar el
   compiler ni defaults de otro template. El brief solo se requiere si ese diseño
   lo usa, sin inventar fuentes factual/editorial/comercial alternativas.
6. Implementar `project.ts` como proyección de datos validados a props. No leer
   otra invitación, consultar DB desde la vista o resolver medios por orden/nombre.
7. Crear `definition.ts` con `defineTemplate` y `build.ts` server-only con
   `defineBuild`, y registrarlos (ver «Registro central» abajo). Los lectores
   (schemas, compilación, proyección, loader, preview, metadata y publicación)
   resuelven la release exacta en el registro; no se amplían uniones ni guards
   por template. No crear una URL/lifecycle alternativos.
8. Conectar selección comercial y settings confiables en el flujo existente de
   #278. Un segundo cliente del mismo diseño requiere únicamente datos, settings
   y assets autorizados, sin archivos, registro o despliegue por cliente.
9. Probar fixtures abundante/reducido y dos proyectos: determinismo, release
   desconocida, opciones inválidas, cruce de assets/datos, stale approval,
   preview/publicación exacta, CSS aislado y snapshot público durante edición.
   Ejecutar lint/types/unit/build, integración y E2E según la frontera afectada;
   inspeccionar 320/390/768/1440, foco, contraste, motion y fallbacks con media real.

## Registro central (#366)

`templates/registry.ts` es el único lugar que enumera versiones. Cada versión
exporta desde `templates/<id>/vN/definition.ts` un `defineTemplate({...})`:

| Campo | Uso |
| --- | --- |
| `release` | Identidad exacta `id@versión`, la misma persistida en el documento. |
| `label`, `theme` | Etiqueta operativa y tema base del renderer. |
| `selectable` | `false` deja la versión solo-render (snapshots existentes, selector de autoría). |
| `eventTypes` | Tipos de evento admitidos en producción y mensaje de rechazo; omitido = sin restricción. |
| `documentSchema` | Schemas estrictos `draft` y `published`. |
| `project` | Proyección del documento validado a props del renderer. |
| `load` | Import literal diferido de `Invitation.tsx`. |
| `production` | Receta confirmada (#278): variante, `settingsSchema`, `privateSettingsSchema`, `defaults`, foto, capacidades ejecutables, transporte. `null` en Shared. |
| `legacyDocuments` | Solo Shared: acepta documentos legacy y el documento Shared de hechos. |

La definición es segura para cliente: no importa compiladores ni código
server-only, porque `ProductionSettings` y la conversión de solicitudes la leen.
El compilador (`build`) vive en `templates/<id>/vN/build.ts` y se registra en
`templates/builders.ts` (server-only). Ese mapa usa
`satisfies Record<RegisteredTemplateId, …>`: typecheck falla si una versión
registrada no tiene compilador o viceversa. Un `import()` diferido de un
compilador desde la definición rompe `next build`, porque los compiladores
importan `server-only` y la definición se alcanza desde componentes cliente.

Los lectores leen `release`, buscan la definición y validan con su
`documentSchema`: `AuthoredRuntime*Schema`, `RuntimeDraftDocumentSchema` y
`PublishedInvitationDataSchema` se componen desde el registro;
`compileRuntimeConfig`, `renderRuntimeConfig`, `InvitationRuntime`,
`loadInvitationData`, la metadata de `[slug]`, `productionSettings`,
`projectRuntimeBuild` y `ProductionSettings` resuelven la definición exacta.
`templates/registry.test.tsx` recorre el registro y exige fixtures abundante y
reducido por versión, que compilen, validen como draft y publicado, y rendericen.

### Qué descarga un invitado

Todas las invitaciones vendidas salen de la misma ruta, `/[slug]`. El `import()` de
`load` separa el código en el servidor, pero no en el navegador: Next.js reúne en esa
ruta los componentes de cliente de todas las plantillas y cada invitado los descarga,
aunque su invitación use una sola
([guía de Next.js](https://nextjs.org/docs/app/guides/lazy-loading#importing-client-components)).

Por eso lo pesado de un diseño, como sus escenas o su bordado, se trae con `import()`
desde un archivo de cliente, dentro del efecto que lo monta: `LiveScenes.tsx` en los
diseños por escenas y `Embroidery.tsx` en Hilo azul. Un `import` normal de ese código en
cualquier archivo `"use client"` de la plantilla, aunque sea por una constante, vuelve a
repartirlo a todos. `pnpm test:runtime-bundle`, después de `pnpm build`, mide lo que
comparten todas las invitaciones y falla si pasa del límite; también corre en cada PR.

### Archivos que se tocan para añadir una plantilla

1. La carpeta `templates/<id>/vN/`: `Invitation.tsx` + CSS, `manifest.ts`,
   `schema.ts`, `compile.ts`, `project.ts`, `fixtures.ts`, `definition.ts`,
   `build.ts` y sus pruebas; assets en `public/invitation-releases/<id>/vN/`.
2. Una línea en `templates/registry.ts`.
3. Una línea en `templates/builders.ts` (exigida por typecheck).
4. Una entrada en el mapa de fixtures de `templates/registry.test.tsx`
   (exigida por typecheck).

Siguen siendo explícitos, fuera del alcance de #366: la familia comercial en
`lib/portfolio/catalog.ts`; reglas de onboarding por diseño
(`lib/onboarding/filter.ts`, `lib/actions/project-onboarding.ts`); y los diseños
que usan la producción simplificada (`production/flag.ts`, #365). Desde #400 una
familia nueva no requiere migración: la base comprueba pago, alcance, revisión,
dueño del archivo y que la release sea la del diseño pedido, y la receta exacta
la valida la aplicación. Las tres familias anteriores (Rosa, XV romántico y Luz)
conservan sus reglas v1 en SQL; una v2 de ellas sí la requiere. Una plantilla de
XV reutiliza documento y compilador de `templates/xvRecipe/` y solo declara su
aspecto.
Una versión nueva de un diseño existente (v2) se registra igual; la anterior
queda con `selectable: false` y `production: null`, de modo que sigue
renderizando sus snapshots y solo hay una receta de producción por diseño.

Los assets de release están en `public/invitation-releases/<id>/vN/`, con licencia
y procedencia. Una versión incluye JSX/CSS, fuentes, artwork y semántica de
presets. Un rediseño incompatible crea v2: conservar v1 para snapshots existentes.
Los arreglos compatibles necesitan regresiones; JSON versionado no congela todos
los píxeles del navegador.

Shared conserva CompositionPlan/SectionFrame y sus catálogos como contrato
específico. Los diseños nuevos no deben ampliar ese motor para poder existir.
Basic/Editorial permanecen por referencias reales, sin nuevos diseños legacy.
Ver [ADR-0031](adr/0031-template-production-consolidation.md) y
[auditoría de retirada](audits/invitation-template-consolidation.md).

## Selección operativa de Rosa (#278)

El workspace confirma Tul floral y guarda `projects.production_settings` mediante
un RPC privado con revisión esperada. La presentación pertenece al template: los
nuevos proyectos usan sus defaults y el operador solo elige fotografía autorizada
y foco. Presets previamente fijados permanecen compatibles, sin selector visual.
El pedido confirmado y
`projects.catalog_design_id` gobiernan la selección; el snapshot de solicitud no
es autorización. Rosa genera sin brief creativo, desde facts/assets autorizados
más settings persistidos. Otra familia comercial sin adaptación se rechaza; los
proyectos históricos sin selección conservan Shared.

Generación, aprobación y publicación comparan la revisión del evento leída antes
de compilar. Los cambios relevantes de settings, contenido, permisos o pago
efectivo invalidan
aprobación; los metadatos administrativos no. Las invalidaciones no reemplazan
la invitación pública anterior. Ver [ADR-0032](adr/0032-confirmed-production-settings.md)
y [operación, migración y evidencia local](qa/issue-278/README.md).

## Segunda implementación (#181)

`xv-romantico@1` incorpora una dirección de papelería floral con fotografía
editorial y transporte organizado. Tiene JSX/CSS, manifest y contratos propios;
usa las mismas fuentes canónicas, Kit, almacenamiento y lifecycle. No modifica
los documentos de Rosa/Shared. `xv-romantico` es una familia comercial explícita,
con confirmación de Jardín floral y defaults cerrados; su demo sigue preparando.
La migración aditiva de #181 amplía únicamente las recipes permitidas y las
invalidaciones por fuentes; no migra clientes ni snapshots. El segundo cliente
aporta facts y media, sin cambios de código/registro/deploy.

Ver [inventario de capacidades](template-capabilities.md),
[decisión](qa/issue-181/decision.md) y [evidencia](qa/issue-181/README.md).

## Variantes cerradas del Kit (#307)

Hero y Countdown comparten vistas entre Rosa y XV mediante variantes de
composición tipadas. Los templates conservan identidad y CSS; los manifests
publican soporte y recetas históricas sin nuevos settings o campos persistidos.
Ver [guía](kit-variants.md) y [ADR-0033](adr/0033-closed-kit-component-variants.md).
