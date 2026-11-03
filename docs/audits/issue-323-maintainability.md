# #323 — Calidad de código y mantenibilidad

Auditoría de diagnóstico, 2026-11-03. Referencias: #323, epic #319.
Base: `origin/main` actualizado por `git fetch origin`, SHA
`feb5abd5f07f41fe1eaf34c725999c5b8cbdc6de` (commit: 2026-11-03T12:10:12-05:00).
Trabajo aislado: rama `codex/323-maintainability-audit`.

## Resultado y límites

Se identifican 13 candidatos: 6 P1 y 7 P2; ninguno se clasifica P0 con esta evidencia.
Las prioridades expresan riesgo de mantenimiento, no explotación ni incidentes
productivos demostrados. No se implementan soluciones, cambian contratos, acceden
datos alojados ni aplican migraciones. No se autoriza retirar consumidores legacy.

Método: lectura de código, consumidores, pruebas, ADR/OpenSpec, issues abiertos,
regresiones recientes y archivos/descripciones de PR abiertos. Los escenarios de
fallo que siguen se deducen del control de flujo; no se presentan como pruebas de
inyección de fallos ejecutadas. No hay medición de frecuencia real del operador,
complejidad ciclomática, cobertura porcentual ni prueba visual/E2E en esta entrega.
La frecuencia indicada es exposición al cambiar el dominio, no telemetría.

Contratos consultados: `AGENTS.md`, skill canónica
`.agents/skills/invitation-design/SKILL.md` y `adapters/novi.md`,
`openspec/specs/event-onboarding/spec.md`, ADR-0021, ADR-0031 y ADR-0032.
ADR-0017 está supersedido por ADR-0021; el alcance de ADR-0016 es histórico y no
invalida las releases posteriores. ADR-0032 sigue rotulado propuesto/no desplegado:
no se usa esa fecha como estado operativo actual.

## Cambios en curso y deduplicación

- PR #318 / #313: captura Primera Comunión, extensiones a producción y dispatch de
  Luz; revisados listado de archivos y descripción. Conserva IDs internos de pasos
  deliberadamente. No registrar como defecto la ausencia de esa funcionalidad en
  main ni proponer ahora renombrar IDs persistidos.
- PR #312 / #310: Countdown por proyecto, actions/settings y pruebas. No proponer
  otro selector ni diagnosticar como vigente un arreglo de esa rama.
- PR #326 / #322: diagnóstico de seguridad sobre el mismo SHA. Ya registra el Map
  del rate limiter y borrado tokenizado de comprobantes. C13 referencia ese trabajo;
  C06 trata consistencia/compensación general, sin duplicar el defecto de permisos.
- #114 ya solicita aislamiento de fixtures; #129 ya solicita regresiones públicas
  y E2E de pagos; #43 registra divergencia histórica del contrato cupos. Su estado
  abierto no demuestra que las suites actuales fallen.
- #278, #296 y #133 conservan decisiones de producción/runtime. #324 y #325 son
  auditorías vecinas, no autorización para reescribir templates u observabilidad.

## Inventario accionable

Costos relativos: S = cambio focal y pruebas de una superficie; M = varios
consumidores/casos; no son estimaciones en horas. “Accidental” describe duplicación
o hueco observado; no presupone intención de su autor.

### C01 · P1 · Origen RSVP resuelto de dos maneras

**Hecho:** `src/lib/validation/guests.ts:38` (`resolveSiteUrl`) normaliza un dominio
sin esquema a HTTPS; `src/lib/actions/organizer-accounts.ts:176` lee directamente
la misma variable y conserva ese dominio sin esquema. Ambos usan localhost como
fallback. `buildRsvpLinkForImplementation` termina llamando `new URL` sobre el
fallback cuando no existe deployment válido (`src/lib/guest-rsvp/build-rsvp-link.ts`).
**Escenario deducido:** con `NEXT_PUBLIC_SITE_URL=invita.example.com` y sin deployment,
un consumidor normaliza y Organizer puede lanzar; sin variable ambos producen un
link local. No se verificó la configuración de producción.
**Impacto:** compartir invitaciones depende de qué consumidor resuelve el origen.
**Remedio:** un resolver validado para ambos, conservando precedencia del deployment;
decidir explícitamente política de ausencia fuera de local. **Costo S**, accidental;
exposición alta al cambiar despliegue/RSVP. No intervenir mantiene divergencia.
**Prueba previa:** dominio sin esquema, HTTPS, variable ausente y deployment válido/inválido.

### C02 · P1 · Lecturas de onboarding pierden la distinción error/ausencia

**Hecho:** `project-onboarding.ts:60-101` (`findAccess`/`getProjectOnboarding`) extrae
`data` sin comprobar errores en acceso y varias lecturas paralelas; assets fallidos
se devuelven como `[]`. En upload, `:306-307` solo lee `count`, y `null` se vuelve cero.
**Impacto:** una lectura fallida puede parecer enlace inexistente, ausencia de fotos
o capacidad disponible; dificulta soporte y puede continuar un upload sin conocer
el conteo. No se demuestra superar restricciones de BD.
**Remedio:** diferenciar error de ausencia en estas lecturas y devolver un resultado
estable; no convertir error de conteo en cero. **Costo S**, accidental, exposición alta
al mantener onboarding. **Prueba previa:** dobles con error en cada consulta y lista
legítimamente vacía; conservar mensaje público que no revele existencia del token.
Cruzar con #321; diagnósticos/telemetría corresponden además a #325.

### C03 · P1 · Resultado comercial puede rechazar una promesa fuera del contrato

**Hecho:** `project-onboarding.ts:72` promete `Result<Record<string, unknown>>` y
otras acciones usan uniones similares. Save/complete/upload atrapan fallos de
`loadProjectCommercialAccess`; delete lo espera sin catch (`:360`). `findAccess`
crea el cliente fuera de un catch. `ProductionOnboardingForm.tsx:55` y sus handlers
esperan `result.success`, sin traducción local de excepciones.
**Impacto:** un fallo de configuración/comercial puede saltar el mensaje previsto
y abandonar el flujo normal de error/reintento. No se ejecutó ese fallo por HTTP.
**Remedio:** normalizar esas excepciones esperadas en el límite de acción existente,
sin wrapper global que esconda errores de programación. **Costo S**, accidental,
exposición alta. **Prueba previa:** lanzar error de carga comercial/configuración y
comprobar unión de error, ausencia de mutaciones y posibilidad de reintento.

### C04 · P2 · Constantes de archivos repetidas pese a un límite existente

**Hecho:** `storage/project-assets.ts:249` exporta `MAX_CLIENT_PROJECT_ASSETS=5`;
`validation/project.ts:232` declara otro 5; `project-onboarding.ts:307` compara con
literal 5 y la UI `ProductionOnboardingForm.tsx:80` imprime 5/10 MB/MIMEs literal.
**Impacto:** cambiar la política exige encontrar copias y puede desalinear ayuda,
validación y acción. El límite actual coincide; no se afirma un bug de cantidad.
**Remedio:** reutilizar límites/MIMEs actuales en consumidores activos y retirar
constante sin consumidores tras verificarla. **Costo S**, accidental, exposición media.
**Prueba previa:** rechazo en el límite y texto/accept coherentes; no probar solo
que una constante vale 5. El conteo concurrente requiere análisis separado de #321.

### C05 · P2 · Errores de concurrencia interpretados desde texto SQL

**Hecho:** `project-onboarding.ts:196-197` repite tres veces
`error.message.includes("Revision conflict")`; `project-agreed-total.ts:41` usa
`includes("not found")`. **Impacto:** cambiar el mensaje del RPC puede transformar
un conflicto recuperable en DB_ERROR sin fallo de tipos.
**Remedio:** acordar discriminante estable con RPC y mapearlo una vez en cada
frontera; no cambiar SQL histórico. **Costo M** por compatibilidad, deuda accidental,
exposición media en acciones revisionadas. **Prueba previa:** conflicto real/local,
error inesperado y éxito, incluyendo mensajes variables. Cualquier migración sería
otro issue con revisión/local requerido. No hay evidencia de conflicto perdido hoy.

### C06 · P1 · Eliminación/compensación de assets tiene semántica divergente

**Hecho:** `project-assets.ts:298-312` borra metadata, espera Storage.remove y omite
su resultado antes de devolver éxito, pese al comentario que dice reportar el fallo.
`project-onboarding.ts:374-383` hace Storage primero y luego metadata; un fallo de
BD deja metadata sin objeto. Rollback de upload `:322` también ignora resultado.
**Impacto:** éxito con objeto huérfano o fallo con metadata rota; reintentos y soporte
difieren según actor. Es análisis estático, no pérdida de archivos reproducida.
**Remedio:** definir resultado y recuperación verificables por operación; compartir
solo la pequeña compensación usada por ambos consumidores, manteniendo gates y
contención independientes. No prometer transacción entre BD y Storage.
**Costo M**, accidental sobre una limitación deliberada, exposición alta en assets.
**Prueba previa:** cada combinación de fallo Storage/metadata/cleanup y reintento,
primero con dobles y después stack local. Coordinar con #322 (permisos) y #325
(reconciliación); no abrir otra corrección del comprobante de PR #326.

### C07 · P1 · DTO de onboarding se pierde y se reconstruye por casts

**Hecho:** `project-onboarding.ts:72` devuelve un Record genérico; la página
`src/app/start/[token]/page.tsx:17` lo convierte manualmente a otro objeto;
`ProductionOnboardingForm.tsx:21` vuelve a definir `ProductionInitial`. La página
tipa assets sin `asset_intent/display_order`, que el formulario sí contempla.
**Impacto:** cambios en el contrato productor no obligan a actualizar consumidores;
la compilación no protege campos omitidos. No prueba datos malformados en producción.
**Remedio:** DTO compartido para el resultado y reutilización del tipo en ambos
formularios; parsear campos desconocidos donde entren datos no confiables, no
agregar copias de reglas de negocio. **Costo S/M**, accidental, exposición alta al
ampliar eventos. **Prueba previa:** fixture mínimo y completo, assets semánticos,
producción y flujo histórico; verificar que eliminar un campo requerido rompe tipos.
Coordinar con PR #318 antes de editar esas superficies.

### C08 · P2 · Validación de contacto comercial duplicada

**Hecho:** `validation/service-request.ts` y
`actions/service-request-admin.ts:16-55` repiten noMarkup, fecha calendario,
contacto email/teléfono y límites 100/160/500. Hay diferencias legítimas: admin no
requiere cotización/consentimiento/idempotencia. PR #318 modifica ambos por evento.
**Impacto:** cada nuevo tipo o regla de contacto requiere varias ediciones.
**Remedio:** extraer únicamente campos/primitivas compartidas para esos dos schemas;
conservar refinamientos y requisitos particulares de cada actor. **Costo S**,
accidental, exposición alta comercial. **Prueba previa:** misma matriz de contactos,
fechas inexistentes y límites en ambos; consentimiento/cotización siguen solo donde
corresponda. No fusionar payloads de admin y público. Cruzar con #320.

### C09 · P2 · Dispatch de releases repetido en varias fronteras

**Hecho:** `runtime/loadInvitationData.ts:58-96` repite la unión de guards
Shared/Rosa/XV/Luz tres veces; `renderRuntimeConfig.ts:13-15` proyecta por release;
`runtime/actions.ts:216-227` tiene otro dispatch de manifest/settings/compiler.
El registro ya contiene múltiples consumidores reales. PR #318 amplía este último
para Luz, por lo que su ausencia en main es trabajo en curso.
**Impacto:** añadir una release exige comprobar varias listas y casts de settings.
**Remedio:** primero prueba de exhaustividad entre allowlist y fronteras aplicables;
si confirma duplicación reducible, helper tipado para la unión de documentos que
comparte forma. Conservar imports literales, schemas exactos y ownership del template.
**Costo M**, deuda parcialmente deliberada (allowlist), exposición alta catálogo.
**Prueba previa:** cada release registrada, desconocida y versión inválida; sin
fallback a latest/legacy. Coordinar #324 y PR #318; no crear framework de plugins.

### C10 · P2 · Organizer concentra persistencia y estados visuales

**Hecho:** `OrganizerPortal.tsx` tiene 821 líneas; `loadPortal:85`, `signIn:146`,
`signOut:174`, `saveGuest:196`, `deleteGuest:268` y render comparten estados y guard
`operation`. Contiene casts de resultados `:112/:126/:245`; la lógica pura de
invitados ya vive en `lib/organizer/guests.ts`.
**Impacto:** cambios de auth/lista/edición requieren razonar sobre un mismo estado;
la longitud sola no demuestra fallo. **Hipótesis:** separar el acceso a datos
reduciría costo de probar fallos/reintentos; no hay medición de ahorro.
**Remedio:** extraer primero controlador de carga/escrituras con un consumidor real,
conservar token estable de reintento y guard; no mover JSX solo para bajar líneas.
**Costo M**, clasificación accidental por verificar, exposición media/alta Organizer.
**Prueba previa:** login/logout, fallo de recarga, respuesta perdida al crear y
reintento sin duplicados. #315 ya cerrado/#316 mergeado arregló ancho; no repetirlo.

### C11 · P2 · Schema retirado aparenta validar algo que descarta

**Hecho:** `validation/project.ts:255-260` llama `BriefV2ContentSchema.safeParse`
en superRefine y descarta el resultado (`void parsed`) sin agregar issues, pese al
comentario “Fail-closed”. Su consumidor `create-client-project.ts:37` retorna siempre
`LEGACY_FLOW_RETIRED` después de parsear. No se encontró consumidor UI activo de esa
acción en `src` (búsqueda por símbolo).
**Impacto:** contrato engañoso y mantenimiento de un flujo retirado; no es una ruta
actual demostrada de persistencia sin validar. **Remedio:** documentar/tipar el tombstone
y revisar si es necesario conservar schema/tests; retirar únicamente sin consumidores
verificados. **Costo S**, retirada deliberada con residuo accidental, exposición baja.
**Prueba previa:** invariancia de LEGACY_FLOW_RETIRED y ausencia de escrituras. No
extender esta limpieza a Basic/Editorial, retenidos explícitamente por ADR-0031.

### C12 · P1 · Gates verdes no ejercitan las acciones tokenizadas completas

**Hecho:** `actions/project-onboarding.test.ts:15-20` llama a su grupo “rate limit
observable”, pero solo comprueba `MAX_CLIENT_PROJECT_ASSETS===5`; no importa ni
invoca la acción. La integración `private-project-onboarding.test.ts` comprueba
permisos RPC; no sustituye el flujo de errores de la acción. `.github/workflows/ci.yml`
solo ejecuta lint/typecheck/unit/build, sin integración/E2E. Existen otras pruebas
puras y journeys; no se afirma ausencia de toda cobertura.
**Impacto:** C02/C03/C06/C13 pueden escapar al gate habitual pese a 1.550 unitarios.
**Remedio:** reemplazar ese test mal rotulado por pruebas de comportamiento de las
acciones relevantes y añadir gate local reproducible para la unidad aprobada; valorar
CI de integración por separado con fixtures aislados. **Costo M**, accidental,
exposición alta por cada cambio de onboarding. **Prueba previa:** error de lectura,
conflicto, comercial no disponible, fallo parcial y retry. Reusar #114/#129/#43 para
trabajo ya registrado; no inferir sus fallos históricos como resultados actuales.

### C13 · P2 en mantenibilidad · Rate limiter local sin ciclo de vida

**Hecho:** `project-onboarding.ts:24-40` conserva un Map por proceso; entradas se
reemplazan al reutilizar el hash pero nunca se eliminan. Un hash nuevo queda aun
si el acceso después no existe. Instancias no comparten conteos.
**Impacto:** memoria crece con claves distintas y el límite depende de instancia;
no se midió agotamiento. **Remedio:** límite/expiración de entradas y política de
instancias según contrato; reutilizar infraestructura solo si sirve a este caso.
**Costo M**, implementación local deliberada y retención accidental, exposición por
tráfico, no frecuencia de edición. **Prueba previa:** reloj controlado, muchas claves,
límite de capacidad, ventana y rechazo. **Duplicado de seguridad:** PR #326 lo
clasifica SEC-02 P1; esa prioridad prevalece para corrección. No abrir issue paralelo.

## Top 5 por beneficio/riesgo

Orden propuesto para revisión, sin aprobar reparaciones automáticamente:

| Orden | Unidad pequeña | Beneficio y riesgo de cambio | Pruebas antes de editar |
| --- | --- | --- | --- |
| 1 | C02 + parte de C12: errores de lectura/conteo | Evita estado falso; S, sin schema | Error por consulta, vacío legítimo, cero uploads ante fallo de conteo |
| 2 | C03: resultado estable en acciones | Recupera error visible/retry; S | Excepciones comerciales/configuración, cero mutaciones |
| 3 | C01: resolver origen RSVP único | Evita links inválidos; S | Matriz de URL y precedencia de deployment |
| 4 | C07: DTO compartido | Menos cambios invisibles al ampliar eventos; S/M, coordinar #318 | Tipos + fixtures de ambos formularios |
| 5 | C06: recuperación de assets | Evita referencias rotas/huérfanos; M, mayor riesgo | Fallos en ambas fases y reintento, luego Storage/BD local |

C13/SEC-02 conserva prioridad de seguridad en #322 y se agenda allí. C08 es el
siguiente refactor barato después de estabilizar PR #318. C09/C10 requieren primero
pruebas de caracterización y evidencia de beneficio; no justifican reescritura global.

## Backlog y aceptación pendiente

No se abren issues correctivos porque #323 exige correcciones **aprobadas** y todavía
no existe aceptación individual. Para cada unidad del Top 5, el issue futuro debe
referenciar este identificador, limitar archivos/contratos, incluir la matriz de
pruebas anterior y evitar mezclar extracción con cambios de comportamiento.
C12 acompaña cada reparación en vez de convertirse en una campaña genérica de tests.
Las referencias existentes se actualizarían solo después de revisión humana.

## Validación local

Ver resultados exactos al final de esta sección. Dependencias instaladas con
`pnpm install --frozen-lockfile` (pnpm 11.22.0). El primer intento con node_modules
enlazado fue rechazado por `ERR_PNPM_UNSAFE_MODULES_DIR`; se eliminó solo el enlace
del worktree y se instaló dentro del mismo. No se modificó el checkout original ni
se copiaron `.env.local`/credenciales alojadas. No se cambió el lockfile.

No se ejecutan integración ni E2E: esta entrega solo añade documentación y no
prepara/muta un stack de BD. No certifica RLS, RPC, Storage real ni flujo de navegador.
Los resultados de #326/#318 citados en sus PR son evidencia ajena, no ejecuciones de
esta auditoría. Regresión #315 ya resuelta en main; no se reproduce visualmente aquí.

| Comando | Resultado en este worktree |
| --- | --- |
| `pnpm install --frozen-lockfile` | Correcto, 5,3 s; lockfile sin cambios |
| `pnpm lint` | Correcto, 0 errores y 13 advertencias preexistentes |
| `pnpm typecheck` | Correcto |
| `pnpm test` | 197 archivos, 1.550 tests correctos; 10,09 s |
| `pnpm build` | Correcto, compilación, tipos y generación de rutas completadas |
| `git diff --check` | Correcto |

Reproducción focal C01: `node --experimental-strip-types --input-type=module`,
importando el helper real `buildRsvpLinkForImplementation`, sin clientes ni red.
Con fallback `invita.example.com`, slug `evento-demo`, token sintético y deployment
null, lanza `ERR_INVALID_URL`; con `https://invita.example.com` devuelve el link
correcto. Esto confirma el comportamiento del helper, no el journey HTTP completo.
