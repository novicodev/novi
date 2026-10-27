# RSVP Novi en Rosa y XV romántico — #172

Base: `8fe2f5b` de `origin/main`, con PR #308 fusionado. Rama aislada
`codex/172-react-novi-rsvp`.

## Diagnóstico y alcance

Ya existían `guests`, los tokens `?invitacion=`, cupos 1–999 y estados
`pending|confirmed|declined`, paneles admin/organizador, grants y RPC
`get_guest_rsvp_state` / `submit_guest_rsvp`. Estos RPC ligan token+slug y exigen
los grants existentes en proyectos. El invitado responde por toda su reserva;
no escoge otro número de asistentes. La gestión y las persistencias se reutilizan.

Rosa y XV solo ejecutaban WhatsApp. Sus contratos, manifests, compiler y cierre
visual no tenían una entrada para RSVP Novi. El componente legacy también carecía
de estados de envío/recuperación. No se cambia ese consumidor histórico.

La spec antigua `guest-rsvp` conserva el MVP de lectura. La evolución posterior
está en `xv-confirmation-packages`, `base-addons-activation` y las migraciones ya
existentes de confirmación. No se elimina ni se reinterpreta el contrato Astro
`get_guest_rsvp`; tampoco se agrega un RPC.

## Contrato y compatibilidad

Las capabilities de **estas dos releases** amplían el schema estricto histórico
con una propiedad opcional:

```json
{"noviRsvp":{"payload":{"version":1,"source":"invitation-token"},"fallback":"generic"}}
```

No admite datos del invitado, campos desconocidos ni coexistencia con
`whatsappRsvp`. Solo el compiler con `noviRsvp` **y** `guestManagement` genera el
marcador. No se deduce del diseño, brief, presencia del Kit o preferencias.
Los grants contradictorios siguen fallando en el resolver comercial canónico.

No se amplía el schema de Shared ni se agrega otra autoridad de entitlements.
Los documentos históricos sin marcador siguen validando y renderizando igual;
no se añaden defaults al leer. Regenerar crea un candidato nuevo, fingerprinted,
que vuelve a requerir aprobación/publicación. La lectura de snapshots y las
políticas de publicación existentes permanecen iguales. No hay backfill ni
operaciones sobre invitaciones reales.

`useNoviRsvp` coordina los servicios existentes, consulta, escritura, bloqueo
sincrónico de envíos, mensajes, retry y descarte de respuestas fuera del contexto
montado. `NoviRsvp` lee una sola aparición de `invitacion`; un token repetido se
trata como ausente, igual que el loader público. El estado se monta por token+slug;
no hay localStorage, lista pública, server action nueva o estado global de invitados.
El RPC determina qué token pertenece al slug y qué respuesta puede persistirse.

La validación de tokens se separa del generador sin alterar el vocabulario,
longitudes, alfabeto ni entropía. El entrypoint `token.ts` conserva sus exports;
el transporte de RSVP usa el módulo de validación apto para navegador y evita
arrastrar `node:crypto` al cliente.

## Presentación y extensión

Se conserva la coreografía: Rosa incorpora la respuesta a su cierre romántico;
XV a su pausa de confirmación previa a la despedida. Mantienen títulos, fuentes,
paletas y superficies de cada release. Rosa usa botones rectos con inversión de
papel/tinta; XV usa botones redondeados y su acento rosa. Los tokens se suministran
mediante CSS local, sin configuración visual en snapshots. Los nombres se muestran
literalmente, con wrapping; los cupos son informativos y singular/plural.

El Kit comparte únicamente la composición acotada de identidad, cupos, estado,
dos acciones y mensaje. Una futura presentación puede consumir el mismo hook sin
reimplementar RPC ni crear un motor universal de formularios. No hay editor ni
selector administrativo de variantes. La UI administrativa deja de señalar
Novi/gestión como capacidades no ejecutables en estas dos recipes.

Los botones nativos tienen áreas de al menos 48 px, foco visible, bloqueo de envío
y mensajes `role=status`. Al confirmar/rechazar queda deshabilitada la opción
actual y se permite cambiar la respuesta conforme al RPC existente. Sin token,
con token inválido/ajeno y sin JavaScript la invitación sigue legible con una
explicación clara. Errores HTTP o de red ofrecen recuperación sin simular éxito.

## Validación

Todo el material usa
proyectos, contactos, nombres y tokens sintéticos en Supabase local. Ningún token
se incluye en estas capturas o en los documentos de evidencia.


| Comando | Resultado |
| --- | --- |
| `pnpm lint` | 0 errores, 13 warnings preexistentes; ninguno en archivos cambiados |
| `pnpm typecheck` | Pass |
| `pnpm test --maxWorkers=2` | 193 archivos / 1.518 pruebas pass |
| `pnpm test src/invitations/templates/rsvpIntegration.test.ts src/lib/guest-rsvp/novi-rsvp.test.ts` | 10 pruebas pass tras ampliar la aserción sin servicio RSVP |
| `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi-172-stack pnpm test:integration --maxWorkers=1` | 38 archivos / 217 pruebas pass |
| `pnpm build` | Pass con variables del archivo local de pruebas inyectadas al proceso; repetido por Playwright |
| `pnpm test:runtime-bundle` | Pass; preview sin módulos legacy |
| `pnpm test:e2e e2e/react-novi-rsvp.spec.ts --workers=1 --retries=0 --output=/tmp/novi-172-visual-e2e` | 1 pass, sin reintentos, recorrido de ambas releases |
| `pnpm test:e2e e2e/production-settings.spec.ts e2e/rosa-release.spec.ts e2e/shared-runtime-publication.spec.ts e2e/legacy-edit-publish.spec.ts --workers=1 --retries=0` | 9 regresiones pass en el run conjunto; el nuevo test se corrigió y repitió por separado |
| `git diff --check` | Pass |

El run amplio inicial de integración tuvo 200 pass y 17 fallos de entorno: falta
de la migración ya fusionada `20261020220212_readable_event_slugs.sql` y consultas
CLI al nombre de stack equivocado. Se comprobó con `db push --local --dry-run`
que esa era la única pendiente y se aplicó **solo al stack local**
`novi-299-verification`, API `127.0.0.1:55345`, desde `/tmp/novi-172-stack` con el
config de ese stack y las migraciones de main. Se fijó el workdir para las pruebas
SQL; la suite completa terminó 217/217. No se añaden archivos SQL al PR ni se
aplica ninguna migración alojada.

El run conjunto de E2E terminó con las nueve regresiones pass y una aserción
incorrecta del nuevo test: Playwright excluye `noscript` de sus comparaciones de
texto generales. Se verifican ahora su visibilidad y `textContent` directamente.
El template sirve el aviso sin JS fuera de Suspense. El recorrido completo nuevo
pasa contra build de producción. Los cierres tempranos de stream de Next durante
navegaciones del operador aparecieron en stderr, sin fallar esas regresiones.

La cobertura de navegador incluye generación, preview, aprobación, publicación,
regeneración/republicación, estado persistido tras recarga, confirmar y rechazar,
error de lectura/escritura con recuperación, bloqueo de envíos simultáneos, tokens
ausentes/malformados/desconocidos/repetidos/ajenos, cupos singular/plural, teclado,
reserva no editable, HTML genérico/snapshot sin datos privados y fallback sin JS.
El RPC/RLS local verifica además el proyecto sin servicio contratado y rechazo
de estado desconocido. Los tests unitarios mantienen las referencias históricas
Rosa/XV, la exclusión de canales y los schemas Shared/legacy.

## Evidencia visual

Se revisaron las ocho capturas de sección, con fuentes reales cargadas, así como
los estados de confirmación, rechazo y error. Los ocho casos no tienen overflow;
los botones cumplen el área mínima comprobada. [Mediciones](measurements.json).
No se afirma auditoría a11y completa ni validación en dispositivos físicos/Safari.
Los nuevos controles no añaden animación; los journeys de regresión mantienen la
cobertura existente de reduced motion de las releases.

| Release | 320 | 390 | 768 | 1440 |
| --- | --- | --- | --- | --- |
| Rosa | [ver](rosa-ceremonial-section-320.png) | [ver](rosa-ceremonial-section-390.png) | [ver](rosa-ceremonial-section-768.png) | [ver](rosa-ceremonial-section-1440.png) |
| XV romántico | [ver](xv-romantico-section-320.png) | [ver](xv-romantico-section-390.png) | [ver](xv-romantico-section-768.png) | [ver](xv-romantico-section-1440.png) |

Rosa: [confirmada](rosa-ceremonial-confirmed.png),
[rechazada](rosa-ceremonial-declined.png), [error](rosa-ceremonial-save-error.png).
XV: [confirmada](xv-romantico-confirmed.png), [rechazada](xv-romantico-declined.png),
[error](xv-romantico-save-error.png).
