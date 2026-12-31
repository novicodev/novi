# ADR 0035: Producción simplificada: guardar borrador y publicar la revisión vista (#365)

- Estado: propuesto en #365, 2026-12-18; piloto local con Rosa Ceremonial, sin UI ni despliegue.
- Simplifica el ciclo de ADR 0030/0032 sin retirarlo. Seguimiento del piloto en #360.

## Contexto

Producir una invitación React exige generar, aprobar por fingerprint y publicar
lo aprobado (`generateInvitationConfigV1`, `approveInvitationConfigV1`,
`publishApprovedInvitationConfigV1`). La aprobación recompila las fuentes y
compara fingerprints para detectar cambios. Los triggers de invalidación ya
marcan `runtime_draft_stale = true` y avanzan `runtime_revision` ante cualquier
cambio de hechos, settings, brief, media, grants o pagos, y ante toda escritura
del ciclo de vida.

## Decisión

El piloto reduce el ciclo a **guardar borrador → previsualizar → publicar la
revisión vista**, con `runtime_revision` como único token de frescura:

- `saveInvitationDraft(projectId)` resuelve las fuentes con
  `resolveProjectRuntimeBuild`, compila con la release fijada y escribe
  `runtime_draft`, su fingerprint y `runtime_draft_stale = false` con CAS sobre
  la revisión leída. Limpia una aprobación heredada y devuelve la revisión nueva.
- `publishInvitationDraft(projectId, revision)` revalida acceso comercial
  (`onboarding_commercial_ready`) y la coincidencia con el pedido, exige que la
  revisión guardada sea exactamente la vista y no esté obsoleta, copia la media
  con `publishInvitationConfigV1Snapshot` y escribe `published_runtime`,
  `status = 'published'` y `published_at` con
  `where runtime_revision = :revision and runtime_draft_stale = false`.
  Si la escritura falla, la compensación existente elimina las copias.

La aprobación manual pasa a ser el acto de publicar lo previsualizado: la
revisión que vio el operador es la que se publica, o ninguna.

## Alcance y límites

- Solo `rosa-ceremonial` usa estas acciones; las demás releases las rechazan y
  siguen en el flujo de aprobación. Ampliar el piloto requiere otra decisión.
- `resolveProjectRuntimeBuild` sale de `runtime/actions.ts` a un módulo
  `server-only` para no exponerse como Server Action; su comportamiento no cambia.
- Las acciones actuales siguen intactas. Sin UI ni migraciones; no cambia el
  formato de los documentos de Rosa.

## Consecuencias

- Menos estado y una comparación menos por publicación; la garantía de frescura
  depende de que todo origen de datos invalide vía trigger, como ya exige ADR 0032.
- Un cambio de fuentes entre la vista previa y la publicación devuelve conflicto:
  hay que guardar y revisar de nuevo.
- Retirar el flujo de aprobación queda para un Issue posterior de #360.

## Interfaz (#367)

Detrás de `NOVI_SIMPLE_PRODUCTION` (leída en el servidor en cada petición;
activa por defecto desde #368, ver abajo) y solo para `rosa-ceremonial`:

- El workspace muestra el panel **Diseño** (`DesignPanel`): reutiliza
  `ProductionSettings` y `saveProjectProductionSettings` para fotografía y foco,
  muestra paleta y tipografía como solo lectura (las posee la release; un
  cambio exigiría migración) y añade **Guardar borrador**. `RuntimeActions` se
  oculta.
- `admin/projects/[id]/runtime-preview` añade una barra con la revisión
  mostrada, el aviso de borrador desactualizado y **Publicar esta versión**,
  que publica esa revisión o devuelve el conflicto sin publicar.
- Con la variable apagada, o con otra release, el flujo actual no cambia. El
  E2E usa un segundo `next start` con la variable activa sobre el mismo build.

### Pestaña Diseño (#377)

Guardar, previsualizar y publicar ocurren en `?tab=diseno`. La barra
`PublishBar` y un iframe reciben la misma `runtime_revision`; la ruta del
iframe (`runtime-preview/embed?revision=N`) solo dibuja el borrador si su
revisión es N, así que Publicar nunca apunta a una versión que no se mostró.
`runtime-preview` sigue disponible a pantalla completa en otra pestaña. Los
pedidos sin plantilla piloto conservan `ProductionSettings` + `RuntimeActions`,
más un enlace a `/admin/events/[id]/edit` para los eventos legacy.

## Activación por defecto (#368)

Tras el piloto de staging (`docs/qa/piloto-produccion-simple/`), la variable
queda **activa por defecto**: solo `0`, `false`, `off` o `no` la apagan. Sigue
limitada a `rosa-ceremonial`; el E2E de la rama anterior usa `0` en :3100.

## Borrador automático (#408)

`saveAutomaticDraft` guarda el borrador sin operador cuando el cliente termina el
formulario y cuando se corrigen sus datos; guardar la fotografía o su foco en la
pestaña Diseño también lo actualiza.

- Solo asume la variante registrada en el pedido y la fotografía principal que el
  cliente autorizó. Sin variante acordada, con entrega Astro o ante cualquier
  error no hace nada y quedan los controles manuales; el envío del cliente nunca
  falla por esto. La elección del operador se respeta, incluida "sin fotografía".
- Vale para toda plantilla con receta. Las que aún usan aprobación reciben el
  borrador ya generado y siguen exigiendo aprobarlo.
- Publicar sigue siendo un acto del operador. `NOVI_SIMPLE_PRODUCTION` apagada
  también desactiva el guardado automático.
