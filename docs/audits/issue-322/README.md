# #322 — Seguridad, autorización y privacidad

Auditoría de diagnóstico del epic [#319](https://github.com/novicodev/novi/issues/319), iniciada el 2026-11-03. No contiene reparaciones ni autoriza cambios productivos.

## Base y método

- Base: `origin/main`, `feb5abd5f07f41fe1eaf34c725999c5b8cbdc6de`, commit del 2026-11-03 12:10:12 -05:00; fetch realizado durante la auditoría.
- Rama aislada: `codex/322-security-audit`. El checkout original con cambios locales quedó intacto.
- PR abiertos consultados: [#312](https://github.com/novicodev/novi/pull/312), Countdown, `ab09996`; [#318](https://github.com/novicodev/novi/pull/318), onboarding Primera Comunión de #313, `c07ed70`. Sus cambios no forman parte de esta base. El diff de #318 en `project-onboarding.ts` añade un guard de upload para Luz, pero no modifica el borrado aquí señalado.
- Se contrastaron actions, rutas, políticas/migraciones acumuladas, contratos y pruebas. Las conclusiones estáticas no equivalen a verificar el esquema alojado ni a una prueba de penetración.
- No se leyeron credenciales alojadas ni datos de clientes. Los UUID, tokens y archivos de reproducción son sintéticos.

## Matriz de actores y recursos

Permisos derivados del código y de las migraciones de esta base; no inferidos de que un botón esté oculto.

| Actor | Lectura permitida | Escritura permitida | Frontera comprobada en código |
| --- | --- | --- | --- |
| Anónimo sin token | Catálogo y snapshots publicados; muro público de canciones | Solicitud comercial por action validada; inserción directa en muro | `service-requests.ts`; RLS del catálogo; view `published_invitations` invoker; grants del muro |
| Portador de token de onboarding | Evento, brief y assets creativos de un proyecto comercialmente habilitado | Checkpoints/completar; upload/delete estando activo | `findAccess`, hash SHA-256, `onboarding_commercial_ready`, revisión CAS; excepción SEC-01 |
| Portador de token de invitado | Identidad del invitado; estado RSVP según token+slug | RSVP confirmado/rechazado si existe evento y permisos efectivos requeridos | `get_guest_rsvp`, `get_guest_rsvp_state`, `submit_guest_rsvp`; sin acceso anon directo a `guests` |
| Autenticado sin rol/grant | Catálogo; sin datos privados de proyectos o solicitudes | Sin acciones administrativas | `getUser` + `app_metadata.role`; políticas admin; tests RLS |
| Organizer activo | Su cuenta y lista de invitados de su slug | CRUD de su lista y columnas autorizadas, sujeto a entitlement | RLS `organizers … own guests`, predicado restrictivo `guest_management_allowed` |
| Organizer revocado | Su propia fila de cuenta | Sin CRUD de invitados | `organizer_accounts.status='active'` evaluado por RLS; revocación no depende solo de logout |
| Administrador | Solicitudes, proyectos, briefs, pagos, assets y preview | Operaciones administrativas globales; no existe separación por operador/proyecto | `requireAdminGate`/`getAuthorizedClient`; RPC service-only y políticas admin |
| Servicio servidor | Acceso privilegiado | RPCs internas y Storage | Clave servidor en `supabase/server.ts`; revisar autorización antes de crear cliente privilegiado |
| Cron | Sin sesión de usuario | Entrega CAPI | Bearer `CRON_SECRET` de longitud mínima, comparación constante; sin secreto devuelve 401 |

### Evidencias por frontera

- Auth: `src/lib/auth/authorization.ts`, `admin-gate.ts`, `src/lib/supabase/middleware.ts`. Se consulta `auth.getUser`; no se usa `user_metadata` para conceder rol admin. `organizer-accounts.ts` solo lo usa como nombre visible.
- Privados: `20260828000015_private_rls_view.sql`, `20260831000001_project_brief_collaboration.sql`, `20260908010000_project_payments.sql`, `20260902154945_private_project_onboarding.sql`. RLS y grants son capas distintas; revocar una columna no reemplaza revocar SELECT de tabla.
- Publicación: `20260925184324_canonical_shared_runtime_public_route.sql` selecciona snapshots con `e.status='published'`; `src/app/[slug]/page.tsx` despacha desde esa view. `runtime/loadInvitationData.ts` valida documento, slug, modo y release. No se volvió a auditar la composición visual (#324).
- Producción: `runtime/actions.ts` y `productionActions.ts` requieren admin; aprobación/publicación y settings reutilizan lifecycle y CAS. No se propone otra arquitectura.
- Comprobantes: ruta `src/app/(admin)/admin/projects/[id]/payments/[paymentId]/receipt/route.ts` comprueba admin, proyecto+pago+asset+purpose, emite URL firmada de 60 s y `private, no-store`. El bucket `project-assets` es privado.
- Invitados: `20260902225829_organizer_accounts_and_guest_manager_rls.sql`, `20260903000003_organizer_guest_delete.sql` y `20261001231457_base_addons_admin_activation.sql`. Token+slug y permisos efectivos limitan RSVP. La identidad compartida no exige publicación por decisión histórica; no se reporta como IDOR por sí sola.
- Consentimiento: `/api/privacy` usa identidad HttpOnly, validación de origen, cuerpo acotado y RPC service-only; `/api/analytics` valida origen, allowlist, tamaño y consentimiento servidor. CAPI vuelve a autorizar antes del envío. Los logs de onboarding contienen prefijo hash/código/latencia, no el token.

## Hallazgos

### SEC-01 — P1 — El borrado del onboarding alcanza comprobantes del mismo proyecto

**Hecho reproducido en la action con dobles y con Auth/Postgres/Storage locales reales.** `src/lib/actions/project-onboarding.ts:330`, `deleteProjectOnboardingAsset`, carga el asset por UUID y compara `project_id`, pero no selecciona ni valida `purpose`. Acepta el prefijo `${projectId}/`, que incluye el path real de `paymentReceiptPath`: `${projectId}/payment-receipts/...`.

La action ejecuta `storage.remove` antes de `project_assets.delete`. La FK `project_payments_receipt_same_project_fkey`, declarada con `ON DELETE RESTRICT` en `20260908010000_project_payments.sql:39`, protege la fila, no el objeto de Storage. Si Storage acepta la eliminación y SQL la rechaza, se conserva el pago y su metadata apuntando a un archivo ausente; la respuesta es `DB_ERROR`.

**Actor y condiciones:** token activo, proyecto comercialmente habilitado, UUID de comprobante del mismo proyecto conocido y Storage disponible. El listado del onboarding excluye comprobantes: no se ha demostrado un camino público para descubrir ese UUID, ni borrado de otro proyecto. Por eso se prioriza P1; no se afirma explotación anónima general ni incidencia productiva.

**Impacto:** posible pérdida del archivo que prueba un pago. Un error posterior no revierte la eliminación. El caso de control de la reproducción confirma que otro proyecto se rechaza antes de Storage.

**Corrección mínima propuesta:** limitar la consulta y autorización a propósitos creativos admitidos, rechazar explícitamente comprobantes antes de Storage y mantener comprobación de proyecto/ruta. Revisar el orden/compensación para fallos DB sin crear un subsistema nuevo. Añadir pruebas de acción y una integración local de archivo real + pago/FK que asegure que el archivo permanece.

**Reproducción:** `receipt-deletion.test.ts` contiene dos pruebas diagnósticas, separadas de la suite habitual. `receipt-local.test.ts` crea una solicitud sintética, confirma pedido, registra pago real con PNG privado y activa token por pago suficiente; comprueba que el listado no devuelve el comprobante, lo elimina por la action y verifica archivo ausente + pago/metadata conservados. Solo sustituye el adaptador de cookies Next por el cliente servidor local: autorización tokenizada, validación comercial, consultas, RPC, FK y Storage son reales. Sus expectativas describen el defecto de esta base, no el comportamiento que debe preservar una reparación. No prueba el transporte HTTP de Server Actions ni el descubrimiento del UUID.

### SEC-02 — P1 — El limitador del onboarding retiene tokens inválidos sin cota

**Hecho estático:** `project-onboarding.ts:24–38` mantiene un `Map` de módulo sin límite de claves ni eliminación. `getProjectOnboarding` valida solo longitud 32–256 y consume el bucket antes de consultar `findAccess`. Cada token sintácticamente válido y diferente crea una entrada aun cuando no exista acceso; nunca se elimina al caducar la ventana. Reutilizar un token limita ese token, no la cantidad de tokens distintos.

**Actor:** llamador público de la lectura tokenizada; no necesita conocer un token existente. **Impacto demostrado:** retención creciente por instancia y consulta privilegiada por candidato diferente. **Hipótesis no medida:** presión de memoria/disponibilidad bajo carga; no se hizo un ataque de volumen ni se estimó el umbral de caída. El reparto entre procesos/reinicios también evita un límite global consistente.

**Corrección mínima propuesta:** usar el mecanismo compartido de límites existente con una clave de abuso independiente del token, fallo cerrado y retención/capacidad acotadas. Evitar trasladar el crecimiento ilimitado del Map a una tabla sin control. Probar tokens distintos, expiración, concurrencia entre instancias e indisponibilidad del limitador. Coordinar con #325 sin duplicar el issue correctivo.

### SEC-03 — P2 — Muro legado con INSERT anónimo directo sin control de volumen

**Hecho estático:** `20260902210000_susana_songs_public_wall.sql` y `20260902210001_susana_songs_harden.sql` permiten SELECT e INSERT a anon/authenticated con policies `true`. Los límites CHECK acotan campos, pero no filas, frecuencia o retención. No hay consumidor en `src` ni prueba específica encontrada por `rg -n susana_songs src tests`.

**Impacto potencial:** spam y crecimiento de datos por API directa, sin pasar por limitadores de Next. La visibilidad pública es deliberada; no se califica como filtración ni se asume que no haya consumidor externo.

**Remedio mínimo:** confirmar consumidores externos con el propietario y decidir cierre de escrituras si ya no se usa; si sigue vigente, acotar inserciones/retención mediante la frontera existente. No borrar la tabla ni sus datos dentro de esta auditoría. Responsable de diagnóstico operativo: #325.

## Decisiones deliberadas y brechas

- `/start/:token` no expira automáticamente: el plan vigente `openspec/changes/private-request-project-onboarding/plan.md:68–84` lo decide explícitamente. Hash, rotación y revocación existen; no se presenta la ausencia de expiración como defecto nuevo.
- La identidad de invitados por enlace es una capacidad bearer compartida con Astro; no requiere evento publicado en `get_guest_rsvp`. ADR-0005 es histórico y su prohibición de escrituras ya no describe los RPC RSVP actuales. Para permisos reales se usaron las migraciones posteriores, no ese texto obsoleto.
- Los roles admin de RLS se leen del JWT: un cambio de rol puede esperar a su renovación en accesos directos al Data API. Falta una prueba de degradación con JWT emitido previamente; no se afirma escalada desde metadata editable. Verificar la garantía de revocación requerida antes de proponer cambios.
- Falta prueba negativa del cliente tokenizado contra un comprobante de su propio proyecto; las pruebas existentes de privacidad de pagos cubren anon/plain y Storage directo, no esta action privilegiada.
- Falta prueba de carrera entre autorización inicial y revocación/rotación durante una operación Storage. Es una brecha de cobertura, no evidencia de explotación.
- No se acreditan escaneo exhaustivo de secretos históricos, pentest, headers de todos los despliegues, configuración Auth alojada ni auditoría de cada consumidor Astro externo.

## Pruebas y límites de validación

Dependencias instaladas con lockfile congelado. La primera ejecución utilizó temporalmente las dependencias de #313 tras verificar igualdad del lockfile; se retiró ese enlace y `pnpm install --frozen-lockfile` creó dependencias propias antes del build y la integración. No cambió el lockfile.

| Comprobación | Resultado |
| --- | --- |
| Reproducción aislada de SEC-01 | 2/2 tests; Storage y BD simulados, control de otro proyecto incluido |
| Reproducción SEC-01 con stack local real | 1/1 test; token activo, pago, PNG privado, eliminación y FK reales |
| Unitarios de main | 197 archivos, 1.550 tests correctos |
| Lint | 0 errores, 13 advertencias en archivos de la base |
| Typecheck | Correcto |
| Build | `pnpm build` correcto con dependencias propias; primer intento con symlink externo rechazado por Turbopack, resuelto sin cambios de código |
| Integración local | 38 archivos, 217 tests correctos en stack aislado de main; no usa los stacks de #310/#313 |
| E2E / producción | No ejecutados; esta entrega no modifica comportamiento ni acredita publicación |

Comandos de reproducción desde la raíz del worktree:

```sh
pnpm install --frozen-lockfile
pnpm exec vitest run --config docs/audits/issue-322/vitest.config.ts
# Requiere .env.test.local, stack aislado de main y pnpm seed:admin:
pnpm exec vitest run --config docs/audits/issue-322/local.config.ts
pnpm lint
pnpm typecheck
pnpm test --maxWorkers=2
pnpm build
NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi322-local pnpm test:integration --maxWorkers=2
git diff --check
```

Stack exclusivo `/tmp/novi322-local`, project id `novi-322-audit`, API `127.0.0.1:55381`, DB `127.0.0.1:55382`. Se copiaron las migraciones de la base exacta, cambiando únicamente identidad/puertos del config local. Todas aplicaron al crear el stack. Las suites usan el guard de identidad local del repositorio; no leen `.env.local`. La reproducción limpia exclusivamente los IDs sintéticos que crea.

Se consultaron el changelog y la documentación oficial de [RLS y grants](https://supabase.com/docs/guides/database/postgres/row-level-security). Las conclusiones sobre Novi se sustentan en las rutas anteriores; la documentación externa no prueba la configuración productiva.

## Backlog propuesto y siguiente dominio

| Orden | Unidad correctiva propuesta | Dependencia / no duplicación | Aceptación mínima |
| --- | --- | --- | --- |
| 1 | SEC-01: proteger comprobantes de borrado creativo/tokenizado | Relacionado con #106/#111; revisar pruebas de privacidad existentes; no cubierto por PR #318 | Token activo + UUID del comprobante no cambia objeto ni fila; otros proyectos rechazados; asset creativo válido sigue funcionando |
| 2 | SEC-02: limitar abuso del onboarding con memoria/retención acotadas | Reutilizar infraestructura, coordinar #325 | Tokens diferentes no eluden el presupuesto; expiración y concurrencia verificadas; fallo cerrado |
| 3 | SEC-03: confirmar y acotar muro legado | Confirmar consumidor Astro; coordinar #325 | Política acorde con uso confirmado y prueba directa anon |

Estos son candidatos para aceptación, no issues correctivos ya aprobados ni reparaciones entregadas. Se consultaron issues abiertos del repositorio y búsquedas por comprobante/onboarding: no se identificó un correctivo abierto específico para SEC-01. No se cerró #322 ni se marcó completo el epic. El siguiente diagnóstico es #320, preservando la separación de dominios y la base auditada.


## Correctivo U01 (#335)

Las reproducciones históricas `receipt-deletion.test.ts` y `receipt-local.test.ts`
(se conservan en el commit base `0671531`) se convirtieron en regresiones seguras
descubiertas por los runners normales:

- `src/lib/actions/project-onboarding.asset-deletion.test.ts`: rechazos sin llamadas destructivas y borrado creativo compatible.
- `tests/integration/onboarding-asset-deletion.test.ts`: PNG privado, comprobante/pago reales, aislamiento de proyecto y tokens rotados/revocados.
- `e2e/production-onboarding.spec.ts`: solicitud real de borrado manipulada con UUID de comprobante y borrado creativo permitido.

El diagnóstico anterior describe la base auditada, no el comportamiento corregido.
