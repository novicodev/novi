# #325 — Operaciones, rendimiento y observabilidad

Fecha de inspección: 2026-11-03 (America/Bogota). Base: `origin/main`, `feb5abd5f07f41fe1eaf34c725999c5b8cbdc6de`, commit del 2026-11-03 12:10:12 -05:00. Epic #319. Diagnóstico, sin reparaciones.

## Dictamen y límites

**La recuperación comercial y de CAPI tiene mecanismos concretos, pero el repositorio no acredita detección y recuperación operativa sin intervención manual.** Hay evidencia durable, transacciones, idempotencia y fallos seguros; faltan señales que distingan degradación de funcionamiento esperado, seguimiento del respaldo y automatización verificable de retención. No se acredita un incidente productivo ni un P0.

Se inspeccionaron código, migraciones versionadas, contratos, workflow CI, tests existentes y PR abiertos. No se leyeron `.env.local`, datos alojados, logs productivos, historial remoto de migraciones ni configuración privada de Vercel. No se invocó el cron, Meta ni una solicitud/RSVP real. Despliegue activo, plan/Fluid Compute, variables efectivas por entorno, secretos, cron ejecutándose, alertas externas, backups y restauración: **Por confirmar**. Ausencia en el repositorio no demuestra ausencia en el proveedor.

Clasificación: **hecho** = rama de código/configuración observable; **inferencia** = consecuencia de un escenario definido; **cobertura ausente** = sin prueba en esta auditoría. Las medidas y alertas siguientes son propuestas, no SLO aprobados ni servicios instalados.

## Contratos y cambios aún abiertos

- `AGENTS.md`, ADR-0021 (ciclo generate → preview → approve → publish; sustituye el ciclo de ADR-0017, que queda como antecedente de compensación), ADR-0024 (pedido/pago/activación), ADR-0029 (consentimiento servidor), `openspec/changes/commercial-funnel-analytics/spec.md` y `docs/commercial-analytics.md`: conservar publicación aprobada, ledger canónico, sink recuperable y consentimiento actual. No introducir estados paralelos ni tracking que bloquee ventas.
- PR #312: variantes Countdown y migración `20261027235249_countdown_project_selection.sql`; PR #318: onboarding Primera Comunión y migraciones `20261103190116_first_communion_event_type.sql`, `20261103191822_luz_production_onboarding.sql`. Inspeccionadas sus listas de archivos: modifican publicación/configuración, no reparan cron/retención/telemetría aquí descritos. No contar esas migraciones abiertas como pendientes de producción de main.
- PR #326 (#322), #327 (#323), #328 (#321), #329 (#320): diagnósticos, no reparaciones. Revisadas descripciones y archivos de #326/#328/#329 y descripción de #327. Hallazgos comerciales, de assets y permisos se delegan a sus diagnósticos; este informe no los vuelve a abrir.
- #85 ya requiere causas internas diferenciadas en el runtime conservando el 404 público. OPS-03 pertenece allí. #61 (grants explícitos, fecha objetivo ya pasada) requiere revisar estado real antes de declarar incumplimiento o migración pendiente. #129 cubre regresiones críticas de pagos/E2E. No se deduce que estos issues abiertos equivalgan a defectos aún presentes en todas sus partes.

## Inventario operativo

| Servicio / tarea | Dependencia y configuración versionada | Disponibilidad y recuperación |
|---|---|---|
| Vercel / Next.js | `vercel.json`, `next.config.ts`, `package.json`; Node 24 en CI; `NEXT_PUBLIC_SITE_URL` | Alojamiento y funciones; configuración efectiva y despliegue no comprobados. Variables públicas requieren rebuild. Rollback de código no revierte SQL ni datos. |
| Supabase Auth/Postgres/Data API | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, servidor `SUPABASE_SECRET_KEY`; fallbacks legacy en `src/lib/supabase/server.ts` | Dependencia compartida de solicitud, pagos, publicación y RSVP. Tests con stack local; sin failover/restore acreditado aquí. |
| Supabase Storage | `invitation-assets`, código de media publicada y reglas SQL; `next.config.ts` permite optimización remota | Hero/galería/audio y comprobantes; fallos de assets pueden coexistir con página HTTP 200. Verificar objeto y contenido, no solo respuesta del HTML. |
| Intake / handoff | `SERVICE_REQUEST_HMAC_SECRET`; `NEXT_PUBLIC_WHATSAPP_NUMBER` opcional | HMAC, rate limit y referencia durable; WhatsApp es clic, no entrega de mensaje. No rotar secretos a ciegas: inventariar consumidores/token vigentes. |
| Demos Astro externas | claves `NOVI_DEMO_<SLUG>_ORIGIN`; `src/lib/portfolio/demo-routing.ts` | Rewrites derivados en configuración; origen ausente/inválido omite rewrite. Cada proyecto externo es otra dependencia de despliegue/assets. Demo nativa Luz tiene ruta propia. |
| Pixel | `NEXT_PUBLIC_META_PIXEL_ID`, SDK `connect.facebook.net`; elección confirmada por servidor | Opcional; bloqueo de SDK no debe impedir solicitud. Encolar en `fbq` no acredita recepción. |
| CAPI inmediata | `META_CAPI_ENABLED`, `META_CAPI_DATASET_ID`, `META_CAPI_ACCESS_TOKEN`, `META_CAPI_GRAPH_VERSION`, `META_CAPI_LEAD_SOURCE_URL`, opcional `META_CAPI_TEST_EVENT_CODE` | `after()` tras evidencia persistida; Lead/Contact/Purchase comparten claims durables. Fallo deja recuperación al cron. |
| Cron CAPI | `GET /api/cron/meta-capi`, `CRON_SECRET` >=32 caracteres, `0 9 * * *` | Un respaldo diario; 20 eventos por llamada, 5 s máximo por HTTP, `maxDuration=120`. Capacidad teórica 20/día si solo queda respaldo; tiempo total incluye RPC y proveedor. Verificar límites reales del plan. |
| Retención analytics | RPC privada `expire_commercial_attribution()` | Limpia atribución/interacciones/entregas según política 180 días; no hay scheduler versionado que la invoque. Ejecución externa: Por confirmar. |
| Reconciliación sink | RPC privada `reconcile_commercial_analytics(...)` | Reconstruye evidencia del owner; triggers toleran fallos con warning para no revertir negocio. No hay reconciliación periódica versionada. |
| CI | `.github/workflows/ci.yml` | PR a main/manual: install congelado, lint, tipos, unitarios, build. Sin integración/E2E, bundle gate, CWV ni smoke postdeploy en ese workflow. |
| Fuentes | `src/app/layout.tsx`, `next/font/google` | Dependencia de build; fallo de descarga no prueba fallo de runtime previamente desplegado. Cuatro familias globales: medir costo antes de eliminar alguna. |

Inventario derivado de `.env.example` y consumidores, sin valores efectivos. La plantilla todavía menciona `novi_ads_consent` en un comentario; la autoridad actual es `novi_consent_id` y su revisión servidor (ADR-0029). No usar esa nota antigua como autorización. Verificar variables Production/Preview/Development por presencia y coherencia, sin copiar valores ni habilitar CAPI en previews.

## Matriz de flujos críticos

| Flujo | Salud observable hoy | Fallo que detecta / que oculta | Recuperación mínima y prueba de salida |
|---|---|---|---|
| Solicitud | `service-requests.ts:observe`: requestId, code, latencyMs, accepted/rejected | Persistencia/config/rate limit diferenciados; no hay alerta versionada | Conservar clave de idempotencia; verificar respuesta y fila sintética en local. Reintentar sin crear otra solicitud; excluir rechazos de validación del error técnico. |
| Pagos / conversión | Ledger y UUID congelado; trigger de analytics warning; sink privado | Negocio puede confirmar aunque sink no se entregue; warning sin monitor no dispara recuperación | Revisar owner antes de reconciliar sink con RPC privada. Comprobar un UUID y valor originales; jamás volver a registrar un pago para recrear tracking. |
| Publicación | Resultado de acción, fingerprint, CAS y snapshot | Conflicto vs media; no hay evento operacional estructurado común | Resolver causa, regenerar/preview/aprobar con fingerprint vigente. Mantener snapshot anterior; leer ruta y assets del fixture local. No saltar gates. |
| Invitación pública | Render o 404; loader valida release/snapshot/slug | Error DB y ausencia terminan igual sin causa interna (OPS-03) | Diferenciar causa internamente; no exponer PII ni cambiar gate público. Verificar fixture conocido y petición de slug inexistente por separado. |
| RSVP | Resultado RPC y mensaje UI; `busy` evita doble envío simultáneo local | `getNoviRsvpState` devuelve null tanto en error como ausencia; UI puede marcar invalid | Releer estado antes de repetir la misma respuesta; probar localmente confirmación/declinación y caída RPC. No sumar respuestas como eventos incrementales. |
| Lead/Contact/Purchase CAPI | Contadores JSON cron; entregas con status/reason/attempts/lease | Un HTTP 200 puede contener failed/retry, o enabled:false por config inválida | Corregir proveedor/config con revisión; lease expira; reponer solo failed elegibles conservando UUID/target/tiempo y consentimiento. Comprobar acuse de API y luego recepción externa por separado. |
| Pixel / analítica browser | Cola sessionStorage máx.100, TTL24h; mismo UUID en retry | SDK bloqueado o sesión cerrada puede perder medición; 400/403/413 se descartan | No reenviar ventas para restaurar Pixel. Probar SDK simulado/local; recepción/deduplicación real Meta requieren ensayo separado autorizado. |
| Demos/assets | Rewrite + caché immutable para `_astro` | Sitio principal sano no prueba origen externo ni audio/imagen | Smoke de contenido por demo/asset aprobado; comprobar hash/ruta y rollback del origen afectado. |

## Hallazgos priorizados

### OPS-01 · P1 · Configuración CAPI inválida se confunde con desactivación deliberada

**Hecho:** `src/lib/analytics/capi.ts:capiConfig` devuelve null tanto con flag apagado como con token ausente, dataset incoherente, versión/URL inválida. `src/app/api/cron/meta-capi/route.ts:GET` responde 200 `{enabled:false}` en ambos casos; `capi-immediate.ts` retorna sin warning si no hay config. Los fallos permanentes del proveedor incrementan `failed` pero el cron también responde 200. Un monitor solo de HTTP no detecta esas pérdidas de entrega.

**Impacto/inferencia:** activar el flag con configuración defectuosa o recibir rechazos permanentes puede dejar tracking sin entregar pese a cron HTTP exitoso. No implica ventas perdidas ni demuestra configuración productiva defectuosa.

**Corrección mínima propuesta:** diferenciar disabled e invalid_config con código seguro y señal operativa; observar contadores y último éxito, manteniendo negocio independiente. No registrar token ni cuerpo de Meta. Aceptación: tests de flag apagado, flag encendido/config inválida y respuesta failed producen señales distintas, sin HTTP externo. Unidad correctiva propuesta: «Distinguir estado CAPI y alertar por rechazo/configuración»; sin duplicado específico entre issues abiertos inspeccionados.

### OPS-02 · P1 · Respaldo diario acotado sin señal de atraso

**Hecho:** cron diario en `vercel.json`; `deliverCapi` reclama `p_limit:20`, ejecuta un lote y retorna. Ventana de evento <7 días en `capiEvent`; claims SQL usan lease 5 minutos y backoff. `docs/commercial-analytics.md` ya advierte el límite; no se encontró monitor versionado de backlog ni cron faltante.

**Impacto/inferencia:** si falla la vía inmediata, 100 eventos elegibles necesitan al menos cinco ejecuciones diarias en condiciones ideales; entradas sostenidas >20/día hacen crecer la cola del respaldo y pueden vencer antes de envío. Retries consumen capacidad. No se conoce volumen/atraso real. No afirmar que toda entrega normal está limitada a 20/día: el intento inmediato reclama por UUID.

**Corrección mínima propuesta:** medir pendientes, edad del evento elegible más antiguo, último cron y margen antes de vencimiento; aprobar scheduler/capacidad según volumen antes de cambiar frecuencia/plan. Aceptación local: 21 eventos reclamables dejan uno pendiente tras un lote; recuperación respeta consentimiento, leases e IDs. Unidad: «Instrumentar capacidad y latido de recuperación CAPI». No contratar servicio ni cambiar cron en esta auditoría.

### OPS-03 · P1 · Fallos de lectura públicos/RSVP sin clasificación operacional

**Hecho:** `src/app/[slug]/page.tsx:PublicInvitationPage` llama notFound ante error o ausencia; `src/invitations/runtime/loadInvitationData.ts:loadInvitationData` devuelve null ante config, DB, schema, slug o release incompatible sin registrar causa. `src/lib/guest-rsvp/novi-rsvp.ts:getNoviRsvpState` retorna null ante error RPC; `src/invitations/kit/rsvp/useNoviRsvp.ts:load` marca invalid si recibe null. No hay métrica de esos resultados en esas rutas.

**Impacto/inferencia:** monitor de 5xx no detectaría el caso de errores retornados por Supabase en esos caminos y soporte no puede separar token inválido de indisponibilidad usando esas señales. Excepciones de transporte no capturadas pueden producir otro resultado; no se generaliza toda caída a 404.

**Corrección mínima propuesta:** códigos internos allowlisted y correlación segura; conservar 404/fail-closed público. **Reutilizar #85 para runtime**, añadiendo escenario DB caída vs ausencia. Tratar lectura RSVP como unidad acotada adicional y coordinar con #323, sin abrir refactor general. Aceptación: mocks de error DB, fila ausente, snapshot inválido y release desconocida emiten causas diferenciadas; logs sin token/slug personal/nombres.

### OPS-04 · P1 · Retención y reconciliación dependen de intervención no verificada

**Hecho:** `expire_commercial_attribution` existe en migraciones `20261007211900` / `20261009005410`; búsqueda global solo encuentra definiciones/grants y la instrucción de ejecución periódica en `docs/commercial-analytics.md`. No hay caller programado versionado. Triggers `capture_commercial_analytics` toleran fallo del sink con warning; `reconcile_commercial_analytics` permite recuperación privada pero tampoco tiene tarea periódica versionada.

**Impacto/inferencia:** sin operación externa, política 180 días no se ejecuta y omisiones del sink persisten, impidiendo que CAPI materialice esos eventos. Riesgo de crecimiento/costo y retención extendida; **no se afirma que ya ocurra**. La instrucción manual existente es un runbook parcial, no un scheduler.

**Corrección mínima propuesta:** verificar responsable y ejecución externa sin consultar PII, después proponer job autorizado con latido, dry-run local/medidas agregadas y revisión de política. Separar correctivos «Automatizar/verificar retención analytics» y «Detectar/reconciliar omisiones del sink». Aceptación: fixture local anterior/posterior al corte; conservar evidencia financiera y UUID; fallo de tarea alerta sin revertir negocio. Coordinar retención con #322; no ejecutar borrados aquí.

### OPS-05 · P2 · Rendimiento y costo de carga sin evidencia continua

**Hecho:** `package.json` y workflow no ejecutan Lighthouse/CWV; no se encontraron `instrumentation*` o collector web-vitals en `src`. `scripts/check-runtime-bundle.mjs` comprueba módulos/chunks, pero explícitamente no bytes/carga real; tampoco está en CI. No se encontraron alertas de latencia ni presupuesto de transferencia en ese workflow.

**Impacto:** build verde no distingue regresión móvil, asset pesado, latencia del origen demo o costo de optimización de imágenes. No demuestra que la web sea lenta ni que el proveedor no tenga RUM externo.

**Corrección mínima propuesta:** medición reproducible en tres journeys de abajo y presupuesto relativo tras línea base; llevar checker existente a CI si se acepta. Reutilizar #85 para aislamiento/tamaños, limitar un eventual issue nuevo al protocolo de rendimiento. Aceptación: artifacts y comparación entre dos builds con misma máquina/red/fixtures; datos de campo separados.

## Escenarios históricos: qué se puede confirmar

- Cron/CAPI: código actual tiene autorización timing-safe, cola, recuperación y pruebas `route.test.ts`, `capi.test.ts`, `capi-immediate.test.ts`. No se presupone que un fallo histórico siga activo. Estado real de cron/SDK/Meta: no inspeccionado.
- Migraciones: archivos y PR permiten enumerar cambios, **no identificar cuáles faltan alojados**. Comparar SHA del deployment y ledger de migraciones por un operador autorizado; simular secuencia en stack local y revisar ACL, nunca hacer push linked para diagnosticar. Una RPC inexistente en inmediato deja warning y recuperación cron, pero si faltan RPC compartidas también falla el respaldo.
- 403: `/api/analytics` rechaza origin/host/cross-site antes de persistir; cron inválido retorna 401. `browser.ts` descarta 403 como terminal. Un 403 de proxy/Storage debe diagnosticarse por componente y cabeceras, no mezclarse con permiso de cron. No se reprodujo 403 productivo; no se propone relajar CORS/RLS ni exponer secretos. Probar host/origin válidos y no válidos con mocks existentes antes de atribuir causa al proveedor.

## Rendimiento: protocolo de medición (sin mediciones inventadas)

El issue admite medir **o documentar cómo medir**. Se entrega protocolo; no se ejecutó Lighthouse, RUM ni navegación productiva. No hay cifras actuales LCP/INP/CLS/TTFB acreditadas.

| Journey reproducible | Preparación y acciones | Qué registrar |
|---|---|---|
| Landing → catálogo → diseño → `/request` | Build producción local, sin hosted env; fixtures públicos/sintéticos. Abrir `/`, navegar catálogo real y ficha, seleccionar configuración sin enviar solicitud. | 5 corridas frías y 5 calientes por ruta, móvil 390 y escritorio 1440; LCP/CLS/TTFB, JS/imagen/fuentes transferidos, main thread, waterfall y errores. Medir antes/después del consentimiento con SDK bloqueado y simulado. |
| Catálogo → demo | Elegir demo nativa `/invitaciones/luz-de-gracia/demo` y, en desarrollo, origen Astro loopback explícito. Misma red y caché por caso; scroll/abrir controles de media sin auto-play. | HTML principal y recursos del origen externo por separado; bytes/dimensiones de hero, lazy loading, audio bajo elección, fallos de assets y cache headers. Sin origen local, marcar demo externa no cubierta. |
| Invitación publicada → RSVP | Stack Supabase local documentado + evento/invitado sintéticos publicados por flujo normal; ruta `/<slug>` y token solo del fixture. Probar cargar/scroll/confirmar/declinar/releer y luego RPC fallida controlada. | Tiempo hasta contenido, interacciones y persistencia; comparar anónimo/personalizado sin compartir caché; trace local redactado, sin token en nombre de artifact. No usar invitación de cliente. |

Preparación: `.env.test.local` desde ejemplo y stack `127.0.0.1:553xx`, seed admin; revisar `playwright.config.ts` para producción local puerto 3100. Ejecutar `pnpm build`/`pnpm start --port 3100` con entorno exclusivamente local. DevTools Lighthouse móvil/Performance con CPU y red fijas; registrar versión Chrome, SO, hardware, perfil de throttling, viewport, SHA, fixture y mediana/rango. Lighthouse lab no sustituye INP de visitas reales; registrar interacción en Performance como diagnóstico sin llamarla p75 de producción.

Campo posterior, con aprobación independiente: usar CrUX/Search Console si hay muestra pública suficiente o evaluar collector mínimo; agrupar por familia de ruta, dispositivo y release, jamás token/slug individual ni query string. LCP ≤2.5 s, INP ≤200 ms y CLS ≤0.1 al p75, separado móvil/escritorio, son referencias de [Web Vitals](https://web.dev/articles/vitals), no resultados de Novi. En bajo tráfico informar muestra insuficiente. Para lab proponer alerta de regresión de bytes/tiempos >20% frente a mediana base, repetida en tres corridas idénticas; el 20% es presupuesto inicial revisable, no estándar CWV.

## Alertas propuestas y costo operativo

| Señal / umbral inicial | Razón y acción / responsable propuesto |
|---|---|
| CAPI flag on + invalid_config, failed nuevo o cola inaccesible: primera ocurrencia | No hay retry útil sin corregir causa. Backend revisa código seguro/config privada; no incluir respuesta cruda Meta. |
| Cron sin éxito >26 h | Margen inicial 2 h sobre cadencia diaria, ajustable según scheduler real. Operaciones revisa autorización, invocación y DB; alarma aunque HTTP esté 200 con disabled inesperado. |
| Evento elegible pendiente >24 h, o demanda de respaldo >20/día | Evidencia de degradación de vía inmediata/capacidad. Warning; escalar urgente si edad ≥5 días por ventana de 7 días. Contar también evidencia aún no materializada en deliveries. |
| Solicitud: ≥3 fallos técnicos/15 min y >5% de intentos | Umbral inicial para reducir ruido en bajo volumen; separar abuso/validación/cotización. Ausencia de tráfico no prueba caída. Backend revisa requestId/código/latencia. |
| Canary sintético local/preview falla dos veces consecutivas | Propuesta de job futuro con fixture propio, sin datos de clientes y cleanup revisado; incluir contenido/asset, no solo HTTP. Operaciones distingue deployment, DB, permisos y origen externo. |
| Retención sin éxito >48 h si se adopta ejecución diaria; reconciliación con discrepancias nuevas | Periodicidad propuesta, aún no configurada. Reportar counts/edad sin PII; revisión privada antes de cualquier reparación. |
| CWV p75 sobre referencia con muestra suficiente; lab >20% repetido | Frontend revisa waterfall por recurso y release; no contratar RUM ni invalidar caches globales automáticamente. |

Costos **Por confirmar**: plan Vercel, funciones/duración/cron, Storage/egress/transformación de imágenes, base/backups y herramientas externas. El respaldo tiene cota de 20 envíos ×5 s =100 s de espera HTTP por invocación, más DB/overhead (no es tiempo facturado medido). Aumentar frecuencia aumenta invocaciones y RPC; no garantiza capacidad si el proveedor rechaza. Medir demanda y backlog antes de cambiar plan. Logs con sampling para éxitos y retención acotada; conservar todos los códigos de error agregables sin nombres/contactos/tokens/URLs privadas. Verificar límites/retención/acceso reales en proveedores antes de depender de logs como única evidencia.

## Runbook mínimo propuesto (sin ejecución productiva)

1. Registrar hora, SHA/deployment, entorno y flujo; clasificar efecto en negocio vs tracking. Consultar únicamente señales agregadas/autorizadas. No pegar env, JWT, token invitado, cookie, nombres, contactos ni errores crudos en tickets.
2. Comparar disponibilidad de app, DB y origen de assets/demo; canary de fixture conocido diferencia ausencia deliberada de degradación. Conservar publicación anterior y pago canónico.
3. Para CAPI, comprobar disabled vs inválido, último cron, status/reason y edad de evidencia. Antes de retry verificar consentimiento actual, destino/modo, ventana <7 días y UUID original; lease se recupera después de 5 minutos. `sent` es acuse API, no atribución demostrada.
4. Si falta sink, revisar owner/reconciliación antes de reclamar entregas. No fabricar otra solicitud/pago/UUID. Reparaciones productivas requieren autorización específica y revisión del conjunto exacto.
5. Para publicación, verificar grants, fingerprint, revisión y assets autorizados; regenerar y aprobar antes de publicar. Para RSVP, releer estado después de respuesta incierta antes de reintentar.
6. Para despliegue/migraciones, cotejar versión y prerequisitos, reproducir localmente. Rollback conservador de código solo si compatible con esquema y releases existentes; no borrar migraciones/evidencia. Restore requiere runbook probado en entorno aislado, RPO/RTO y autoridad del propietario, aún Por definir.
7. Cerrar incidente con comprobación del mismo flujo y anotación de inicio/fin/causa/acción, sin datos personales. Definir responsable y canal de cada alerta antes de activarla; no se enviaron notificaciones en esta auditoría.

## Validación de esta entrega

Solo documentación; sin cambios de runtime, SQL, dependencias, configuración, cron o producción. Instalación local `pnpm install --frozen-lockfile --offline` correcta, lockfile intacto. Gates y resultado final se registran abajo. Integración/E2E nuevos, prueba real de restauración, medición de rendimiento y recepción/deduplicación Meta no ejecutados. Los tests existentes con dobles no prueban operación del proveedor.

No se crean correctivos hasta aceptación del diagnóstico, conforme al epic. Propuestas anteriores tienen unidades y aceptación para revisión; OPS-03/runtime y bundle deben incorporarse a #85. La aceptación de #325 no implica que sus riesgos estén reparados.


Resultados locales sobre esta misma base:

| Comando | Resultado |
|---|---|
| `pnpm install --frozen-lockfile --offline` | Correcto; 622 paquetes reutilizados, sin cambios de lockfile. |
| `pnpm lint` | Exit 0; 0 errores, 13 advertencias preexistentes. |
| `pnpm typecheck` | Exit 0. |
| `pnpm test` | Exit 0; 197 archivos, 1.550 pruebas correctas. Incluye tests existentes de analytics, cron y RSVP; sin red real Meta. |
| `pnpm build` | Exit 0; build de producción correcto sin entorno alojado. No acredita deployment ni comportamiento con datos reales. |
| `git diff --check` | Correcto; adicionalmente se comprobó whitespace del archivo nuevo con diff --no-index --check. |

Worktree: `/home/emflocar/Data/worktrees/novi-325`, rama `codex/325-operations-audit`. Los cambios previos de main se conservaron. La entrega se presenta en PR de documentación para revisión; no se crean issues correctivos ni se cierra automáticamente #325.
