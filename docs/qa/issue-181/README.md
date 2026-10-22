# #181 — Segunda dirección, transporte y reutilización

Base: `1c01957` (`origin/main`, #297 y #299 fusionados). Rama aislada
`codex/181-template-capabilities`; el checkout original sucio/atrasado no se toca.
[Decisión y coreografía](decision.md) · [Assets y prompts](assets.md) ·
[Inventario](../../template-capabilities.md).

## Resultado

`xv-romantico@1` produce dos celebraciones XV desde facts, settings y fotografías
sintéticas diferentes, con exactamente el mismo JSX/CSS y release. A incluye
bienvenida, fotografía, Maps, transporte, vestuario, sobres y WhatsApp. B tiene
nombre largo, otra fecha/sede/fotografía y omite bienvenida, transporte, vestuario
y regalos. El fixture reducido puro también omite RSVP; el journey real B sí
captura el contacto sintético distinto exigido por el onboarding base vigente.
No se añade código, registro ni deployment por segunda instancia.

La nueva familia comercial confirma Jardín floral sin editor visual ni brief
obligatorio. Su demo permanece `preparing`: la existencia de una release técnica
no acredita una demo pública ni aceptación comercial. Datos reales del caso solo
orientaron requisitos; no se publican ni se migran proyectos reales.

## Base #299 y entorno autorizado de prueba

Se reutilizaron los contratos, casos y evidencia de [#278](../issue-278/README.md).
El PR #299 consultado en GitHub consta fusionado; su comentario de rollout registra
las dos migraciones alojadas autorizadas en otra sesión. Esa evidencia histórica
no se tomó como permiso ni como verificación nueva de producción.

Esta entrega opera únicamente en `novi-299-verification`: API
`127.0.0.1:55345`, DB `127.0.0.1:55346`, `.env.test.local`, guard de identidad Novi
y admin sintético. No se carga `.env.local`. Antes de utilizar el flujo pasó el
preflight de #299: columnas, RPC service-only, guards, RLS y CAS selectivo.
Después se aplicó **solo en ese stack local**, sin reset, la migración aditiva de
#181 con `supabase migration up --local --workdir .../novi-299-verification`.
No se ejecutó SQL alojado ni se alteraron invitaciones de clientes.

## Revisión final del PR #300 — 2026-10-20

El filtro existente de definiciones recibe el diseño confirmado desde el servidor:
solo `xv-romantico` incorpora transporte en captura y corrección administrativa.
Rosa, el wizard legacy y la captura sin diseño confirmado omiten la rama completa.
El registro y los schemas conservan los IDs históricos; no hay otra fuente de
respuestas. Generar, aprobar y publicar Rosa siguen rechazando transporte activo
en respuestas históricas, incluso aunque el formulario lo filtre.

El contrato mínimo requiere nombre del encuentro, Maps https validado y fecha/hora
de salida. Dirección escrita e instrucciones son opcionales. La dirección vacía
se normaliza a ausencia y el JSX omite su párrafo; se conserva la dirección válida
existente. No cambian CSS, assets, identidad visual, schema de respuestas ni SQL.

La cobertura nueva recorre captura con/sin dirección, Maps inválido, checkpoint y
recuperación, corrección que añade/elimina dirección, preview, aprobación,
publicación y regeneración tras desactivar transporte. Comprueba que la rama
inactiva desaparece del documento, que el snapshot publicado sobrevive a la
edición y que B permanece aislado. Incluye datos históricos y el wizard legacy.

Validación de esta revisión (la tabla posterior corresponde a la entrega inicial):

| Comando | Resultado |
| --- | --- |
| `pnpm lint` | 0 errores; 13 warnings existentes |
| `pnpm typecheck` | Pass |
| `pnpm test --maxWorkers=2` | 185 archivos / 1.474 pruebas pass |
| `NOVI_TEST_SUPABASE_WORKDIR=/home/emflocar/Data/worktrees/novi-299-verification pnpm test:integration --maxWorkers=2` | 35 archivos / 205 pruebas pass; solo loopback |
| `pnpm test:runtime-bundle` | Pass |
| Preflight `issue_181_preflight.sql` | Pass, lectura local; sin reaplicar migraciones |
| `pnpm test:e2e e2e/production-settings.spec.ts e2e/rosa-release.spec.ts e2e/legacy-edit-publish.spec.ts e2e/shared-runtime-publication.spec.ts --workers=1 --output=/tmp/novi-300-e2e-verified` | 9 pass, sin reintentos; build de producción (`pnpm build`) aprobado por webServer con env local |
| `git diff --check` | Pass |

Las primeras ejecuciones de los E2E nuevos detectaron consultas antes de terminar
el checkpoint y la regeneración. Se espera ahora la pantalla de contenido guardada
y la configuración lista para aprobar antes de leer el documento; se conservan
las comprobaciones de datos y ausencia de transporte, sin relajar expectativas.

[Transporte sin dirección, 390 px](transport-without-address-390.png): captura
sintética inspeccionada, sin párrafo vacío ni dirección inventada. Los E2E
conservan comprobaciones responsive a 320/390/768/1440 px, foco y reduced-motion.

Sigue pendiente aceptación visual humana y despliegue/piloto autorizado. Esta
corrección no añade migraciones ni ejecuta SQL alojado, no toca clientes y no
acredita aceptación visual comercial.

## Validación inicial

| Comando | Resultado |
| --- | --- |
| `pnpm lint` | 0 errores; 13 warnings preexistentes |
| `pnpm typecheck` | Pass |
| `pnpm test --maxWorkers=2` | 184 archivos / 1.466 pruebas pass |
| `NOVI_TEST_SUPABASE_WORKDIR=/home/emflocar/Data/worktrees/novi-299-verification pnpm test:integration --maxWorkers=2` | 35 archivos / 205 pruebas pass |
| `pnpm test:e2e e2e/production-settings.spec.ts e2e/production-onboarding.spec.ts e2e/rosa-release.spec.ts e2e/shared-runtime-publication.spec.ts e2e/public-invitation-token.spec.ts e2e/legacy-edit-publish.spec.ts --workers=1` | 16 pass; build de producción mediante `pnpm build` en el webServer con env local inyectado |
| `pnpm test:e2e e2e/production-settings.spec.ts --workers=1 --grep xv-romantico --output=/tmp/novi-181-playwright-final` | 1 pass después del refinamiento final; teclado sobre todos los enlaces, reduced-motion, media decodificada, fallback y sin JS |
| `pnpm test:runtime-bundle` | Pass; preview sin imports legacy; inspección de manifest, no medición de bytes por request |
| Preflights SQL `issue_278_preflight.sql` + `issue_181_preflight.sql` | Pass, solo lectura; funciones invoker y sin EXECUTE anon/authenticated |
| `git diff --check` | Pass |

La integración incluye rechazo de familias/releases/presets cruzados, revision
conflict, permisos/media y preservación de snapshots al cambiar transporte. Las
acciones revalidan servicios contratados al generar, aprobar y publicar: addons
no ejecutables bloquean entrega, sin cambiar snapshots históricos de Shared/Rosa.

Los E2E usan confirmación comercial/pago, captura real de formulario y upload con
consentimiento; no insertan un draft para simular la generación. Prueban selección
confiable, ausencia de brief, preview privado, aprobación/publicación canónica,
conflicto entre pestañas, regeneración y corrección administrativa. Cambiar A no
cambia B y la invitación pública anterior sigue vigente mientras se edita.
Regresiones de Shared, Rosa, Basic, Editorial y tokens incluidas.

## Revisión visual

Referencia: implementación y `dist` Astro originales servidos en loopback,
inspeccionados a 320, 390, 768 y 1440 px. Capturas de referencia privadas fuera
del repositorio, sin redistribuir recursos del cliente. Las capturas aquí son
exclusivamente sintéticas. La fuente actual de hechos del caso prevalece sobre
la hora divergente de Astro; no se corrige el original.

Se conserva la familia visual floral/caligráfica, bienvenida editorial, fecha
monumental, encuentro de transporte, pausa de vestuario/regalos y cierre malva.
Diferencias deliberadas: arte original generado, retrato editorial independiente,
sobre CSS estático y copy dependiente del contenido aprobado. No es una réplica
píxel a píxel. Frente a Rosa con fotografía en arco, el hero sigue siendo floral,
la fotografía tiene su propia pausa y los detalles no se agrupan en una sola
sección. No se ampliaron CompositionPlan/SectionFrame para lograrlo.

Las [mediciones de navegador](browser-measurements.json) registran ocho combinaciones
fixture/ancho con imágenes completas y las cuatro fuentes locales cargadas, y
dos comprobaciones de animación normal (0.65 s) frente a reduced-motion (`none`).
Se inspeccionaron A/B a los cuatro anchos, omisión atómica de opcionales, nombre
largo y secuencia sin huecos. Media se carga por paths públicos opacos después
de publicación y por URL firmada en preview. Fuentes locales con `swap` y
fallback. Teclado/foco, reducción de movimiento, ausencia de overflow y contenido
sin JavaScript verificados. Fallback con fuentes/arte/media bloqueados conserva
nombre, sede, fecha y transporte. Contraste de todas las superficies planas pasa
4.5:1; el halo localizado preserva el centro tipográfico sobre arte floral.

Refinamientos tras inspección:

- El E2E encontró que la pantalla XV agrupaba solo ceremonia/recepción y ocultaba
  los campos nuevos: se añadió transporte al formulario existente y una regresión
  de captura. Se ofrece únicamente al template correspondiente en producción.
- La primera prueba de contraste midió 4.447:1 en un fondo malva: se oscureció el
  texto hasta pasar 4.5:1 sin relajar la expectativa.
- La revisión de media separó carga de decodificación: ahora la captura espera
  `img.decode()`, evitando imágenes cargadas pero aún no pintadas en evidencia.
- Se acotó el retrato desktop a 528 px manteniendo 4:5 para conservar el rostro;
  se mantienen recorte/foco para fotografías con otra relación de aspecto.
- El fixture E2E autentica al actor con su cuenta local sembrada: no depende
  de encontrar al admin en la primera página de usuarios después de integración.
- La bienvenida con solo anfitriones no reserva una columna vacía; el título de
  sobres expresa el modo confirmado sin una condición por cliente.

| Fixture | 320 | 390 | 768 | 1440 |
| --- | --- | --- | --- | --- |
| A abundante | [ver](xv-romantico-a-320.png) | [ver](xv-romantico-a-390.png) | [ver](xv-romantico-a-768.png) | [ver](xv-romantico-a-1440.png) |
| B reducido | [ver](xv-romantico-b-320.png) | [ver](xv-romantico-b-390.png) | [ver](xv-romantico-b-768.png) | [ver](xv-romantico-b-1440.png) |

[Fallback](xv-romantico-fallback.png) · [Panel móvil](production-panel-390.png) ·
[Rosa A](rosa-ceremonial-a-390.png) · [Rosa B](rosa-ceremonial-b-320.png).
Capturas finales de A/B y fallback junto a este archivo; las de Rosa permiten
comparar la diferencia compositiva con contenido también sintético.

## Migración, despliegue y rollback

Nueva migración: `20261020042735_xv_romantico_production_release.sql`.
Requiere primero `20261018235940_project_production_settings.sql` y
`20261019235343_refine_production_settings_sources.sql` de #299.

No añade tablas/columnas, políticas RLS, permisos Storage ni variables de entorno.
Amplía los guards/RPC existentes a otra recipe exacta y conserva el contrato
service-only, revisión esperada, defaults fijados y scope/consentimiento del hero.
Brief/media no seleccionada tampoco son fuentes para esta release. No hace
backfill ni reescribe settings o snapshots existentes. El transporte se persiste
en `form_answers` y se compila al snapshot tipado, no en otra tabla/configuración.

Antes de desplegar: revisión humana del SQL, backup e historial del entorno
objetivo, **autorización explícita para cualquier migración alojada**, aplicación
en orden y ambos preflights de solo lectura. Después desplegar la aplicación y
verificar con datos expresamente autorizados. Un preview automático de Vercel no
aplica SQL ni demuestra el journey del entorno objetivo.

Rollback: retirar primero la aplicación dependiente y restaurar los cinco cuerpos
de funciones desde las migraciones de #299 tras revisar proyectos fijados a
XV romántico. Conservar settings y snapshots; no bajar versiones ni migrar
clientes automáticamente. No se ejecutó rollback ni despliegue productivo.

## Límites y siguiente capacidad

No se habilitaron RSVP interno, galería, música ni sobre animado. La proyección
de guest identity existente no convierte el paquete de gestión en una feature
entregable de estas releases. [Inventario](../../template-capabilities.md)
prioriza #172 por reutilizar los servicios y organizador existentes cuando haya
pedido de gestión; #178 es la siguiente ampliación visual concreta, con lightbox
accesible pendiente; #171 necesita audio autorizado y contrato público; #163 no
es necesario para este caso. No hay nuevo epic ni issues duplicados.

Quedan aceptación visual humana y piloto real medido en el entorno objetivo.
Estas pruebas sintéticas locales no acreditan una entrega de Isabella, el piloto
de producción de #133/#278 ni tiempos comerciales de una segunda instancia.
