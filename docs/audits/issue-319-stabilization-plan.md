# Epic #319 — Consolidación y plan de estabilización

Propuesta para aprobación del propietario. Corte del diagnóstico: 2026-11-03.
Ajuste de planificación del PR #332: 2026-11-04; sin nueva evidencia técnica.
Solo planificación: no crea issues correctivos, implementa fixes, opera producción
ni cierra el epic.

## 1. Resumen ejecutivo

Corregir primero el borrado tokenizado de comprobantes (U01), la recuperación de
assets (U02) y las fronteras comerciales (U04–U06). Atender también la pérdida de
texto y omisión de Maps/WhatsApp (U07–U09). El riesgo principal es la incoherencia
entre lo aceptado, vendido y entregado, junto con errores tratados como ausencia.
El runtime conserva defensas útiles; sustituirlo no resolvería esas fronteras.

**32 hallazgos originales → 30 problemas tras dos fusiones exactas → 29 al
repartir C12 como cobertura transversal → 32 unidades verificables** al separar
F2, OPS-03 y OPS-04 en dos cada uno. Son **21 P1, 11 P2 y ningún P0 demostrado**.
De esas unidades, 28 son candidatas a nuevos issues; cuatro son tramos de tres
issues existentes: U05/#278, U14–U15/#178 y U28/#85. No son 32 issues nuevos ni
32 PR obligatorios. Una unidad M puede necesitar PR secuenciales conservando su
aceptación. Los identificadores Uxx solo pertenecen a este documento.

La complejidad que merece atención está en validaciones divergentes, errores,
contratos repetidos y operación sin señal acreditada. Se mantienen releases
exactas, composición propia del template, Kit, compiler canónico y lifecycle
existente. No hay evidencia para reconstrucción total ni de un subsistema entero.

No se acreditan incidentes productivos: SEC-01 se reprodujo en stack local real;
COM/ONB principalmente en funciones reales; varios escenarios son deducciones.
No se consultaron datos, secretos, logs ni ledger de migraciones alojadas. Las
comprobaciones de §8 pueden cambiar el orden o justificar una reclasificación.
P1 no significa explotación ni venta afectada demostrada. P0 requiere riesgo
crítico demostrado y urgente; complejidad o número de líneas no lo justifican.

Podemos seguir diseñando mientras estabilizamos, pero no debemos vender ni
publicar capacidades sin las garantías correspondientes. §7 distingue experimentación
visual, integración de releases y habilitación comercial/publicación. Las 32 unidades
son el backlog total trazable, no un compromiso de ejecución inmediata: la primera
tanda propuesta se limita a U01/U02 y U04–U06. U03/U10/U11 siguen siendo prioridades
tempranas, coordinadas por dependencias y archivos compartidos.

## 2. Base y preparación comprobada

`git fetch origin main` actualizó referencias sin sobrescribir el checkout original
(`next-env.d.ts` modificado; `demos/` y `docs/audits/` sin seguimiento).
Rama aislada `codex/319-stabilization-plan`, desde
`origin/main=f9dc34323d3bb901a59f526cd783019ef3015257`.
Los seis informes partieron de `feb5abd5f07f41fe1eaf34c725999c5b8cbdc6de`.
Se leyeron completos; sus pruebas se citan como evidencia de sus autores, no como
reproducciones nuevas de esta consolidación.

| Auditoría / PR | GitHub al corte | Informe integrado | Merge |
|---|---|---|---|
| #322 / [#326](https://github.com/novicodev/novi/pull/326) | merged 2026-11-03 | [Seguridad](issue-322/README.md) | c87976a |
| #323 / [#327](https://github.com/novicodev/novi/pull/327) | merged 2026-11-03 | [Mantenibilidad](issue-323-maintainability.md) | a0f4d12 |
| #321 / [#328](https://github.com/novicodev/novi/pull/328) | merged 2026-11-03 | [Onboarding](issue-321/README.md) | 7e33a4e |
| #320 / [#329](https://github.com/novicodev/novi/pull/329) | merged 2026-11-03 | [Comercial](issue-320/README.md) | b687a1d |
| #325 / [#330](https://github.com/novicodev/novi/pull/330) | merged 2026-11-03 | [Operaciones](issue-325/README.md) | 642fa12 |
| #324 / [#331](https://github.com/novicodev/novi/pull/331) | merged 2026-11-03 | [Kit/templates](issue-324-invitation-kit.md) | f9dc343 |

Los seis informes están integrados: se cumple la condición para consolidar sobre
main. [Epic #319](https://github.com/novicodev/novi/issues/319) sigue abierto.
La búsqueda actual `is:issue is:open` devolvió 44 issues, límite 100; se revisaron
los cuerpos relevantes. Un checkbox o título histórico no demuestra ausencia de
implementación: #102, #133, #217, #278 y #296 contienen trabajo ya entregado.
#114/#43 describen fallos históricos; no se declaran fallos actuales sin ejecutarlos.

**Delta #318:** [ya merged](https://github.com/novicodev/novi/pull/318), `49633e4`.
Main conecta Primera Comunión, tres modos de momentos, proyección, settings y
compiler Luz, lifecycle y WhatsApp normalizado de esa vertical. Se verificaron
`productionSettings.ts`, `compileRuntimeConfig.ts`, action y renderer Luz actuales.
No proponer otro #313. Luz conserva `requestEnabled=false`; ese merge no repara
F1, el borrado de comprobantes ni los tres ONB de XV. Las tablas históricas de los
informes sobre Luz no representan el main actual. Migraciones de #318 presentes:
`20261103190116_first_communion_event_type.sql` y
`20261103191822_luz_production_onboarding.sql`; aplicación alojada Por confirmar.

**#312:** [sigue abierto](https://github.com/novicodev/novi/pull/312), head
`ab09996`, GitHub devuelve `mergeable=false`. No contar Countdown por proyecto
como entregado en main ni abrir otro selector. Antes de integrarlo, revisar
convivencia de settings/invalidation SQL con #318 y regresiones de las tres
releases. No se resolvieron conflictos aquí. Su descripción no acredita el estado
actual del ledger alojado ni autoriza migraciones.

Autoridad: AGENTS, skill canónica invitation-design y adaptador Novi;
[ADR-0021](../adr/0021-invitation-config-approval-lifecycle.md),
[ADR-0024 comercial](../adr/0024-base-addons-paid-private-onboarding.md),
[ADR-0029](../adr/0029-server-owned-advertising-consent.md),
[ADR-0031](../adr/0031-template-production-consolidation.md),
[ADR-0032](../adr/0032-confirmed-production-settings.md),
[ADR-0033](../adr/0033-closed-kit-component-variants.md),
[arquitectura](../invitation-architecture.md), OpenSpec `base-addons-activation`,
`event-onboarding`, `public-event-onboarding` y propuesta `template-consolidation`.
ADR-0017 fue supersedido por ADR-0021. Los rótulos antiguos «no desplegado» no
certifican operación actual. Hay dos ADR-0024; se enlaza el comercial por nombre.

## 3. Inventario consolidado

R = reproducido en la auditoría indicada, D = deducido por código,
V = pendiente de verificar. R no significa HTTP/BD/E2E salvo indicación explícita.
S = seguridad, I = integridad, Vt = ventas, C = cliente, O = operación,
Mnt = mantenimiento. Las fichas Uxx de §4 completan para cada fila alcance mínimo,
dependencias, issue, pruebas y rollback. Todas las rutas son del repositorio.

| Origen / ID | Problema concreto y evidencia | Certeza / impacto | Original → revisada | Unidad / issue existente |
|---|---|---|---|---|
| #322 SEC-01 | Delete no comprueba purpose; elimina recibo en Storage antes de FK RESTRICT. `issue-322/receipt-local.test.ts`. | R action y Auth/BD/Storage locales; UUID propio conocido; S/I | P1 → P1 | U01; #129 relacionado; #106/#111 cerrados |
| #322 SEC-02 | Map por token sin expulsión/cota; tokens distintos consumen memoria/consultas. | D; agotamiento V; S/O | P1 → P1 | U03, fusiona C13 |
| #322 SEC-03 | `susana_songs` INSERT anon directo sin frecuencia/retención. | D; consumidor Astro externo V; O | P2 → P2 | U25; sin específico identificado |
| #320 COM-01 | Quote/cierre aceptan extras sin soporte: XV+música rechaza al compilar; Rosa omite. | R funciones, no pedido real; Vt/C | P1 → P1 | U04; #171/#178/#163 son entrega futura |
| #320 COM-02 | Demo ready confirmable aunque receta pending; fixture Jardín. | R funciones; Vt/C | P1 → P1 | U05 dentro de #278 |
| #320 COM-03 | Servidor no exige requestEnabled ni pareja diseño/evento; Luz/XV incompatibles aceptados. | R schemas/quote, D hasta insert; Vt/I | P1 → P1 | U06; #318 no lo repara |
| #321 ONB-01 | Compatibilidad borra xvDedication actual en refine_idea. `correction.ts`. | R funciones; I/C | P1 → P1 | U07 |
| #321 ONB-02 | Maps corto aceptado se omite en canonical; transporte tiene otra política. | R XV; resto D; C | P1 → P1 | U08; coordinar #85 |
| #321 ONB-03 | 123 pasa completitud XV y el compilado válido omite WhatsApp. | R funciones; Vt/C | P1 → P1 | U09; #85 relacionado |
| #323 C01 | Organizer no normaliza origen como guests; helper lanza ERR_INVALID_URL sin deployment. | R helper, D caller; env V; C | P1 → P1 | U12 |
| #323 C02 | Errores de acceso/assets/conteo se vuelven ausencia/[]/cero. | D; I/C/O | P1 → P1 | U10 |
| #323 C03 | Throw comercial/config escapa de Result esperado por UI. | D; C/O | P1 → P1 | U11 |
| #323 C04 | Límites 5/10 MB/MIMEs repetidos; hoy coinciden. | D; Mnt | P2 → P2 | U17 |
| #323 C05 | Clasificar conflicto/not found depende de texto SQL. No fallo actual reproducido. | D; Mnt/O | P2 → P2 | U19 |
| #323 C06 | Delete admin ignora remove; tokenizado invierte orden; cleanup upload ignora fallo. | D; I/O | P1 → P1 | U02, relacionado con U01 |
| #323 C07 | Record/casts/ProductionInitial duplican DTO y pierden campos semánticos de assets en tipos. | D; Mnt | P1 → P2 | U16; preventivo sin pérdida demostrada |
| #323 C08 | Reglas contacto/fecha/límites repetidas en público/admin, con requisitos propios distintos. | D; Mnt | P2 → P2 | U18 |
| #323 C09 | Allowlist/guards/dispatch repetidos, alta exige revisión manual. | D; Mnt | P2 → P2 | U20, fusiona F5 |
| #323 C10 | Organizer mezcla carga/escritura/render; ahorro de extracción no medido. | D, beneficio V; Mnt | P2 → P2 | U23 condicionado |
| #323 C11 | safeParse descartado en schema de acción tombstone; no ruta activa insegura demostrada. | D; Mnt | P2 → P2 | U24 |
| #323 C12 | Test “rate limit” solo afirma constante; CI no corre integración/E2E. | D; cobertura | P1 → transversal P1 | U01–U03/U10/U11; #114/#129/#43 relacionados |
| #323 C13 | Mismo Map sin ciclo de vida de SEC-02. | D; O | P2 → P1 | U03 |
| #324 F1 | Luz conserva hosts en JSON pero solo los renderiza si hay narrativa. | R SSR; I/C | P1 → P1 | U13; #318 integrado no lo resuelve |
| #324 F2 | Shared monta galería por assets sin gate; modal sin foco/trap/retorno. | D; navegador interactivo pendiente; C/Vt | P1 → P1 | U14 y U15, ambos #178 |
| #324 F3 | Schema Luz acepta fecha/lugar publicFacts distintos de moments; compiler no lo genera en evidencia. | R schema; vía productiva V; Mnt | P2 → P2 | U21 |
| #324 F4 | Harness Kit falla process undefined; adaptación incompleta termina timeout. | R ejecución; Mnt | P2 → P2 | U22 |
| #324 F5 | Sin prueba única de renderable/compilable/seleccionable/operable. | D; Mnt/Vt | P2 → P2 | U20; ausencia operacional Luz ya resuelta por #318 |
| #325 OPS-01 | CAPI inválida parece disabled; failed también puede dar cron 200. | D, configuración V; O | P1 → P1 | U26 |
| #325 OPS-02 | Respaldo 20 por cron diario, sin backlog/edad/latido; inmediato es aparte. | D, volumen V; O | P1 → P1 | U27 |
| #325 OPS-03 | Loader/RSVP confunden error y ausencia sin causa operacional. | D; C/O | P1 → P1 | U28/#85 y U29 nuevo |
| #325 OPS-04 | Retención y reconciliación con RPC pero sin caller periódico versionado. | D, ejecución externa V; O | P1 → P1 | U30 y U31 |
| #325 OPS-05 | Sin evidencia continua CWV/carga; checker bundle no mide bytes ni corre CI. | D, rendimiento V; Mnt/O | P2 → P2 | U32; bundle dentro de #85 |

### Duplicados, relaciones y cambios de severidad

- SEC-02/C13 → U03 y C09/F5 → U20 son fusiones exactas, conservando ambos IDs.
- C12 acompaña reparaciones como aceptación; no requiere campaña genérica de tests.
- F2 se divide gate/foco; OPS-03 loader/RSVP; OPS-04 retención/sink. Sus pruebas,
  políticas y rollback son diferentes aunque compartan archivos o dominio.
- SEC-01 autoriza y C06 recupera fallos: no duplicados. COM-01 restringe venta y
  F2 entrega gate/modal: no esperar addon para bloquear oferta imposible. C02 es
  lectura privada y OPS-03 diagnóstico público/RSVP. COM-03 elegibilidad y C08
  primitivas de validación. ONB-03 canal y C01 origen. No fusionarlos por módulo.
- C07 baja P1→P2: tipos débiles y riesgo futuro, sin pérdida/ruptura reproducida.
  No debe preceder arreglos de datos. C13 sube P2→P1 por exposición pública y
  retención sin cota de SEC-02. El resto conserva clasificación original.
- Los P0 de títulos históricos (#278/#296 o auditorías del epic) no se heredan
  como severidad demostrada de un defecto. OPS P1 depende de exposición operacional:
  confirmar trabajo externo puede reducir el cambio, no inventar ausencia de riesgo.

## 4. Backlog para aprobación

Cada ficha es un borrador de issue o tramo de issue existente. S = superficie
focal; M = varios consumidores/casos. No se propone L obligatorio ni fechas.
Antes de crear cada candidato se repite búsqueda de duplicados. «Nuevo» no significa
creado. Dependencias Dxx remiten a decisiones de §9; sin dependencia técnica no
significa prioridad inmediata.

Reglas comunes: preservar evidencia/snapshots y publicación vigente, no recalcular
cotizaciones antiguas, precios ni grants desde intención. Nueva lógica sigue
RED–GREEN–REFACTOR. Cada correctivo pasa lint/typecheck/test/build; integración si
cambia DB/RLS/RPC/Storage y E2E del journey crítico. Solo stack local 127.0.0.1:553xx,
`.env.test.local` y seed admin. Los tests diagnósticos que afirman defectos deben
convertirse en regresiones negativas; no añadirlos al gate sin invertir expectativas.
Si un rollback reintroduciría pérdida/autorización incorrecta, bloquear la operación
afectada y corregir adelante. Migraciones futuras append-only y revisión humana.

### U01 — Proteger comprobantes del borrado creativo · P1 / S / fase 1 / nuevo

Problema/evidencia: SEC-01, eliminación real local antes de FK. Objetivo/mínimo:
autorizar purpose creativo admitido antes de Storage, conservar proyecto/path y
compatibilidad de purpose NULL legado. Módulos: `actions/project-onboarding.ts`,
`storage/project-assets.ts`, privacidad de pagos. #129 relacionado, #106/#111 cerrados.
Aceptación/pruebas: token activo + UUID propio de recibo no cambia objeto/fila/pago;
asset ajeno tampoco; creativo permitido sí funciona; revocado no muta. Unit de
action con cero llamadas remove en rechazos, integración PNG+pago+FK real, E2E
de borrado permitido. Dependencias: ninguna. Compatibilidad/rollback: comprobar
legacy, mantener gate seguro si hay regresión. Fuera: roles nuevos, reconciliación
general, restaurar/borrar recibos reales.

### U02 — Recuperar fallos parciales de assets · P1 / M / fase 1 / nuevo

C06. Objetivo/mínimo: comprobar respuestas de metadata/Storage/cleanup y definir
resultado recuperable por operación, compartiendo helper solo con semántica igual.
Módulos `actions/project-assets.ts`, `actions/project-onboarding.ts` y Storage.
Aceptación: ningún fallo parcial devuelve éxito engañoso; retry converge sin tocar
otro proyecto/recibo. Pruebas de todas las combinaciones, respuesta perdida/doble
retry, integración Storage/BD y E2E error/reintento. Depende U01; serializar con
U10/U11. Compatibilidad: no prometer transacción Storage+BD; conservar referencia
para recuperación. Rollback: impedir operación insegura, conservar datos intermedios.
Fuera: worker global o limpieza masiva de huérfanos.

### U03 — Acotar limitador de onboarding · P1 / M / fase 1 / nuevo

SEC-02/C13. Mínimo: presupuesto de abuso independiente del token, retención/capacidad
acotadas, fallo cerrado; reutilizar infraestructura existente si satisface contrato.
Módulos action y `service-request-rate-limit`/RPC aplicables. Aceptación: muchos
tokens no eluden presupuesto, expiración correcta, memoria acotada y garantía entre
instancias documentada/probada. Pruebas reloj, claves distintas, concurrencia y
backend caído; integración si usa RPC y E2E negativo. Sin dependencia; misma action
que U01/U02/U10/U11 exige secuencia. Compatibilidad: origen de abuso confiable detrás
de proxy sin registrar IP/token. Rollback conserva protección acotada. Fuera: WAF,
nuevo proveedor o carga contra producción; decisión si infraestructura no alcanza.

### U04 — Bloquear extras no entregables en quote/cierre · P1 / M / fase 2 / nuevo

COM-01. Mínimo: cruzar soporte de receta/release usando metadata existente en UI y
servidor, sin otro registry. Módulos `commercial/{quote,order,configuration}.ts`,
configurador, `RequestActions`, submit/conversión. Aceptación: música/galería/sobre
sin soporte no se cotizan/confirman para Rosa/XV; base/Novi RSVP válidos mantienen
precios/canales; histórico intacto. Pruebas matriz diseño/release/addon, integración
rechazo sin jerarquía/grants, E2E selección/cierre válido e inválido. Sin dependencia
obligatoria; acordar frontera y serializar con U05/U06. Rollback mantiene gate servidor,
deshabilita selección afectada. Fuera: construir #171/#178/#163, precios o reescribir
pedidos; esos addons no bloquean este gate.

### U05 — Separar diseño pendiente de cierre entregable · P1 / M / fase 2 / #278

COM-02, tramo del issue existente, no otro vínculo comercial. Mínimo: usar receta
pending para impedir confirmación como entrega disponible y mostrar estado preciso.
Módulos catálogo, `productionSettings.ts`, configurador/cierre. Aceptación: familias
sin receta no se confirman como entregables; Rosa/XV mantienen confirmación exacta;
Luz integrada sigue fuera de venta. Tests tabla de familias/variantes, integración
cero jerarquía al rechazar y E2E de aviso/cierre. D1 decide captación de consultas;
el rechazo de cierre puede prepararse sin cambiar intake. Coordinar U04/U06.
Compatibilidad/rollback: pedidos previos no se borran/migran; atención manual de
alcance acordado; no reabrir gate inseguro. Fuera: adaptar todas las demos, habilitar
Luz, fallback Shared o repetir partes entregadas de #278.

### U06 — Elegibilidad diseño/evento en servidor · P1 / M / fase 2 / nuevo

COM-03. Mínimo: exigir requestEnabled/requestEventTypes en nuevo submit/cierre y
reflejarlo en formulario. Módulos schema service-request, order, actions y RequestForm.
Aceptación: Luz cerrada, XV+boda y variante ajena rechazadas antes de insert/cierre;
legacy sin selección y retry histórico idempotente conservan contrato. Pruebas
schemas/actions, integración cero filas/jerarquía y E2E negativo/positivo.
Sin dependencia dura; coordinar U04/U05. Compatibilidad: separar replay histórico de
nueva solicitud; snapshot nunca autoriza. Rollback bloquea selección afectada y
preserva intake válido. Fuera: fusionar intake y pedido, nuevos tipos o forms únicos.

### U07 — Preservar idea XV actual al corregir answers · P1 / S / fase 2 / nuevo

ONB-01. Mínimo: distinguir vocabulario legacy/actual y conservar xvDedication en
refine_idea sin aprobar texto. Módulos correction/registry/transforms. Aceptación:
tres modos actuales y promociones legacy exact/adapt preservados; doble corrección
idempotente. Pruebas puras, integración checkpoint/relectura y E2E histórico
XV guardar→salir→reanudar. Sin dependencia; coordinar U08/U09 en validadores.
Compatibilidad/rollback con fixtures de ambos vocabularios; detener guardado si
reaparece pérdida. Fuera: backfill o inventar texto ya perdido, cambiar producción.

### U08 — Política Maps coherente de captura a salida · P1 / M / fase 2 / nuevo

ONB-02. Mínimo: política compartida explícita; rechazar temprano formato no soportado
o admitirlo tras revisar schema exacto. Módulos answersSchema, runtimeFacts,
compiler/canonical, transport y schemas de release. #85 relacionado, no cubre toda
captura. Aceptación: ningún link aceptado desaparece sin aviso; ceremonia/recepción/
transporte coherentes; URL ajena/protocolo/credenciales/puerto inseguros rechazados.
Tests corto/largo por Rosa/XV/Shared/Luz aplicables, integración relectura y E2E
mapa publicado. D2 para ampliar formato. Compatibilidad/rollback: no invalidar
snapshots antiguos endureciendo loader; gate de nueva captura y lectura compatible.
Fuera: resolver redirects arbitrarios por red, geocodificación o migración masiva.

### U09 — Exigir WhatsApp ejecutable para canal efectivo · P1 / M / fase 2 / nuevo

ONB-03. Mínimo: normalizador existente en captura/finalización y error cuando falta
canal requerido, manteniendo checkpoints parciales. Módulos registry/production
validation, whatsappRsvp, facts/gate previo a compiler. #85 relacionado. Aceptación:
123 no completa ni produce candidato aprobable con canal requerido; válido normaliza;
Novi RSVP no exige WhatsApp ni permite canales contradictorios. Unit por capability,
integración complete sin transición y E2E corregir→completar→publicar. Sin dependencia
dura; coordinar U08. Compatibilidad/rollback: lectura antigua permitida, corrección
antes de nueva producción, nunca inventar teléfono. Fuera: envío o titularidad real.

### U10 — Distinguir lectura fallida y ausencia privada · P1 / S / fase 1 / nuevo

C02/C12. Mínimo: tratar error en cada query; count fallido no es cero. Módulo
project-onboarding action/tests. Aceptación: errores no aparentan enlace ausente,
lista vacía o capacidad libre; cero uploads con conteo desconocido; mensaje público
seguro y retry. Unit fallo por consulta/vacío legítimo, integración lectura y E2E
recuperación. Sin dependencia; serializar action. Compatibilidad/rollback: preservar
Result y privacidad, bloquear escritura incierta. Fuera: DTO/telemetría pública o
afirmar que se excede actualmente el límite de BD.

### U11 — Normalizar excepciones esperadas de actions · P1 / S / fase 1 / nuevo

C03/C12. Mínimo: traducir fallos esperados de configuración/comercial a Result en
frontera existente, sin wrapper global para errores de programación. Módulos action
y consumidores de Result. Aceptación: findAccess/delete/save/complete/upload no
abandonan error/retry por throw esperado ni mutan después; pruebas throw por frontera,
retry exitoso y E2E mensaje/recuperación. Depende U10. Compatibilidad/rollback:
códigos seguros sin detalles privados, operación bloqueada si autorización incierta.
Fuera: framework general de errores o cambios de reglas comerciales.

### U12 — Un origen seguro para links RSVP · P1 / S / fase 2 / nuevo

C01. Mínimo: resolver compartido con precedencia del deployment y política explícita
sin origen público. Módulos validation/guests, organizer-accounts, build-rsvp-link.
Aceptación: HTTPS/dominio sin esquema/ausente/deployment válido e inválido coherentes;
no throw inesperado ni localhost público silencioso. Unit matriz + consumidor y
E2E copiar enlace sintético sin responder. D3. Compatibilidad: slug/token intactos;
rollback bloquea enlace inválido con mensaje corregible. Fuera: dominios personalizados.

### U13 — Hosts de Luz independientes del mensaje · P1 / S / fase 2 / nuevo

F1, no resuelto por #318. Mínimo: predicado hosts o narrativa y ancla coherente.
Módulo Luz Invitation/tests. Aceptación: hosts-only/message-only/ambos/ninguno sin
pérdida ni sección vacía. SSR + browser 320/390/768/1440, continuación/teclado.
Sin dependencia; antes de entregar Luz. Compatibilidad/rollback: no cambia JSON,
comparar presentación histórica y revisar versión si cambio incompatible.
Fuera: remake visual/artwork o nuevo runtime.

### U14 — Gate de galería e histórico · P1 / M / fase 2 / #178

F2, primer tramo. Mínimo: capability/intent/media autorizados en consumidor Shared,
con decisión explícita de compatibilidad. Módulos Shared Invitation/resolver/fixtures.
Aceptación: sin grant/payload/media no se activa; ajeno/no-gallery rechazado;
histórico válido no desaparece accidentalmente. Unit negativos, integración grants/
assets y E2E publicación. D4; coordinar U04. Rollback conserva lectura compatible y
retira nueva oferta si gate no es seguro. Fuera: layouts nuevos, photo-share,
habilitar Rosa/XV o migrar clientes automáticamente.

### U15 — Foco y teclado del lightbox · P1 / S / fase 2 / #178

F2, segundo tramo. Mínimo foco inicial/trap/retorno, Escape y fondo inactivo en
Gallery del Kit. Aceptación: teclado/touch cierran/abren y foco vuelve al trigger,
sin fuga al fondo al cambiar/cerrar imagen. Pruebas interacción/browser 390/1440 y
reduced motion con Shared. Independiente U14; coordinar tests compartidos.
Compatibilidad: probar consumidores históricos. Rollback seguro puede desactivar
solo lightbox conservando imágenes. Fuera: otro framework/layouts/animaciones.

### U16 — DTO compartido de onboarding · P2 / S / fase 3 / nuevo

C07 reclasificado. Mínimo tipo de retorno compartido sin casts manuales, parseo solo
en frontera no confiable. Módulos action, start page y ambos formularios. Aceptación:
asset_intent/display_order y datos producción/histórico llegan tipados; quitar campo
requerido rompe tipos. Tests tipos/fixtures mínimo-completo y render de formularios.
Después U10/U11, #318 ya integrado. Rollback solo tipos sin nueva persistencia/shape.
Fuera: otra entidad o copia de reglas de negocio.

### U17 — Reutilizar política de archivos · P2 / S / fase 3 / nuevo

C04. Mínimo constantes/MIMEs existentes sin cambiar valores. Módulos storage,
validation/project, action y Production form. Aceptación: rechazo real en cantidad/
tamaño/MIME y ayuda/accept coherentes; no test que solo afirme 5. Tests comportamiento
servidor/UI. Después U02/U10. Rollback mecánico sin DB. Fuera: subir límites,
concurrencia resuelta por constante o dependencia nueva.

### U18 — Primitivas de validación comercial · P2 / S / fase 3 / nuevo

C08. Mínimo extraer únicamente contacto/noMarkup/fecha/límites idénticos. Módulos
service-request schema y service-request-admin. Aceptación: misma matriz de contactos,
fechas imposibles/límites; consentimiento/quote/idempotencia siguen específicos por
actor. Tests comparativos. Después U04–U06. Rollback por consumidor sin datos.
Fuera: schema único público/admin/pedido o cambiar requisitos.

### U19 — Discriminantes estables de errores RPC · P2 / M / fase 3 / nuevo

C05. Mínimo mapear una vez código estable acordado, con compatibilidad del mensaje
actual durante transición. Módulos actions onboarding/agreed-total y RPC solo si
necesario. Aceptación: conflicto/not-found/inesperado distintos aunque cambie texto;
éxito intacto. Unit y conflictos reales en integración local. Después U11.
Compatibilidad/rollback: si requiere SQL, revisar funciones/grants actuales, migración
append-only y rollback compatible; sin editar histórico. Fuera: taxonomy global,
aplicar migraciones o normalizar todos los RPC.

### U20 — Exhaustividad de fronteras por release · P2 / M / fase 3 / nuevo

C09/F5. Mínimo tabla de pruebas con exports actuales para renderable/compilable/
seleccionable/operable/vendible; estados distintos intencionales, sin registry nuevo.
Módulos registry/authoredConfig/loader/render/compileRuntimeConfig/settings/actions
y guía de alta. Aceptación: release registrada alcanza fronteras declaradas;
desconocida/v2 falla cerrado; render-only no equivale a venta; quitar conexión
requerida rompe test. Pruebas parametrizadas, históricos Shared/legacy y coordinación
bundle #85. Después U04–U06; verificar #312 si integrado, sin exigir su merge.
Compatibilidad/rollback sin alterar imports literales/snapshots. Helper solo tras
probar invariantes idénticas. Fuera: plugins, latest, motor universal o mudanza general.

### U21 — Coherencia factual del documento Luz · P2 / M / fase 3 / nuevo

F3. Mínimo refinamiento fecha/lugar de publicFacts y momento principal por release;
evaluar Rosa/XV separadamente. Módulo Luz schema/tests. Aceptación: contradictorio
falla, compiler actual sigue válido, uno/dos momentos respetados. Negativos y
fixtures históricos. D5 antes de endurecer lectura; puede empezar en nueva salida.
Rollback conserva lectura vieja y gate de autoría, nunca reescribe snapshots.
Fuera: afirmar corrupción actual o fusionar schemas de diseños.

### U22 — Harness visual reproducible · P2 / S / fase 3 / nuevo

F4. Mínimo adaptar dependencia Next o aislarla explícitamente sin simular prueba
real de RSVP; smoke. Módulos scripts/qa/kit-variants y docs/fixtures. Aceptación:
checkout limpio completa matriz anunciada, measurements/artifacts, sin process
undefined/timeout; fallo real da exit fallido. Smoke y capturas inspeccionadas con
reloj fijo. Sin dependencia, coordinar U15. Rollback solo tooling, declarar gate
no disponible si falla. Fuera: reemplazar E2E Next o aprobar snapshots sin inspección.

### U23 — Aislar operaciones Organizer si hay beneficio · P2 / M / fase 3 / nuevo condicionado

C10. Primero caracterizar carga/escrituras/retry; extraer un controlador únicamente
si reduce acoplamiento demostrado. Módulos OrganizerPortal/lib/organizer/guests.
Aceptación: login/logout, recarga fallida, respuesta perdida al crear y retry sin
duplicados conservan guard y token estable. Tests comportamiento/E2E fixture.
Después U12. Compatibilidad/rollback por consumidor sin datos; se puede aceptar
caracterización sin extracción si beneficio no se sostiene. Fuera: mover JSX por
líneas, auth nueva o repetir arreglo visual #316.

### U24 — Tombstone legacy explícito · P2 / S / fase 3 / nuevo

C11. Mínimo tipar/documentar acción retirada y retirar parse engañoso solo tras
revisar consumidores. Módulos validation/project y create-client-project. Aceptación:
LEGACY_FLOW_RETIRED para válidos/inválidos, cero escrituras, ninguna UI activa
pierde camino. Tests de rechazo y búsqueda de consumidores. Sin dependencia.
Rollback conserva firma/tombstone si caller externo. Fuera: retirar Basic/Editorial,
tablas o migraciones.

### U25 — Confirmar y acotar muro legado · P2 / S / fase 1 condicionada / nuevo

SEC-03. Primero confirmar consumidor Astro; mínimo cerrar INSERT si retirado o
acotar inserciones/retención en frontera vigente si activo. Módulos políticas
susana_songs y consumidor confirmado. Aceptación: matriz anon/auth/owner acorde al
uso, volumen acotado si sigue; prueba directa Data API local, no solo Next.
D6. Si cambia SQL: revisar grants/RLS, migración append-only, integración/revisión
humana y rollback de permisos sin borrar datos. Fuera: tabla/datos eliminados,
asumir no uso por rg o desplegar al Astro original.

### U26 — Distinguir estado operacional CAPI · P1 / S / fase 4 / nuevo

OPS-01. Mínimo códigos seguros disabled/invalid_config/failed/retry/success,
contadores/último éxito; negocio independiente. Módulos analytics/capi, cron route,
tests/runbook. Aceptación: flag off/on inválido/proveedor rechazado/éxito emiten
señales distintas incluso con HTTP 200; logs sin secreto/cuerpo Meta. Tests dobles
sin red y fallo sin revertir solicitud/pago. Sin dependencia. Rollback retira señal
ruidosa sin activar tracking; UUID/consentimiento intactos. Fuera: activar CAPI o
certificar recepción/atribución real de Meta.

### U27 — Capacidad y latido de recuperación CAPI · P1 / M / fase 4 / nuevo

OPS-02. Mínimo backlog/edad/último cron/margen antes de vencimiento; cambiar scheduler
solo tras medir y aprobar capacidad. Módulos capi/cron/claims/runbook; vercel.json
solo en paso autorizado del futuro correctivo. Aceptación: 21 elegibles dejan uno
tras lote 20; retries/lease/consentimiento/UUID correctos; alerta por atraso/latido.
Unit reloj/dobles e integración local sin Meta. U26 primero; D7 antes de frecuencia/
plan. Rollback vuelve a scheduler anterior conservando alarmas y evidencia.
Fuera: contratación, cambiar cron productivo aquí o llamar 20/día límite del inmediato.

### U28 — Causas internas del loader público · P1 / S / fase 4 / #85

OPS-03 runtime, tramo existente. Mínimo códigos allowlisted DB/config/schema/slug/
release/ausencia y correlación segura. Módulos loader/public page. Aceptación: causas
internas diferenciadas, público fail-closed, sin token/slug personal/PII ni caché de
identidad. Unit por causa y E2E fixture/ausente/fallo controlado. Sin dependencia;
coordinar U20. Rollback de señales sin relajar publicación. Fuera: cambiar 404,
fallback legacy o reabrir todo cache/runtime de #85.

### U29 — Lectura RSVP indisponible distinta de inválida · P1 / S / fase 4 / nuevo

OPS-03 RSVP. Mínimo resultado interno seguro y retry manteniendo privacidad pública.
Módulos novi-rsvp/useNoviRsvp. Aceptación: fallo RPC no certifica token inválido;
ausencia real sigue segura; relectura tras respuesta incierta permite retry sin
duplicar. Unit dobles, integración RPC y E2E confirmar/declinar/releer/fallo.
Sin dependencia; no reutilizar implementación del loader por conveniencia.
Rollback conserva fail-closed, estado previo y retry. Fuera: rediseño/notificaciones.

### U30 — Retención analytics verificable · P1 / M / fase 4 / nuevo condicionado

OPS-04 retención. Primero verificar tarea externa/owner; mínimo usar RPC
expire_commercial_attribution con latido y política aprobada. Módulos RPC/runbook/
job por decidir. Aceptación: fixture antes/después del corte elimina solo atribución
prevista, conserva evidencia financiera/UUID; fallo alerta sin tocar ventas.
Integración local, ejecución repetida idempotente. D7/D8. Compatibilidad: 180 días
técnicos no resuelven aprobación legal pendiente; SQL nuevo exige revisión.
Rollback detiene scheduler; borrado no reversible exige backup/restore ensayados
antes de futura activación. Fuera: ejecutar limpieza productiva.

### U31 — Detectar y reconciliar omisiones del sink · P1 / M / fase 4 / nuevo

OPS-04 sink. Mínimo conteos comparados owner/sink y recuperación por RPC existente
reconcile_commercial_analytics, sin rehacer pagos/UUID. Módulos RPC/sink/runbook/job.
Aceptación: fallo sink no revierte negocio; omisión detectada, replay conserva un
evento original y consentimiento actual, sin delivery duplicada. Integración local
sink fallido/replay/revocación. U26 y D7 antes de operación periódica.
Rollback detiene reconciliador conservando evidencia; no borrar entregas ni alterar
owner. Fuera: nueva outbox, retry de pagos o envío Meta real.

### U32 — Línea base reproducible de rendimiento · P2 / M / fase 4 / nuevo

OPS-05. Mínimo protocolo de tres journeys de #325 con artifacts y presupuesto
relativo tras medir. Nuevo issue solo protocolo/medición; bundle/bytes ya en #85.
Módulos scripts QA/docs y CI si se aprueba. Aceptación: dos builds comparables con
máquina/red/fixtures/versiones fijos: landing→request, demo y publicado→RSVP;
separar lab/local/campo y muestra insuficiente, sin CWV inventados. Checker y artifacts,
E2E local para RSVP. U22 facilita pero no bloquea; coordinar #85/D7 para campo.
Rollback retira gate ruidoso preservando base. Fuera: RUM contratado, CDN nuevo u
optimizar sin waterfall.

## 5. Dependencias y secuencia segura

Orden por riesgo: U01→U02; U03 y U10/U11 protegen disponibilidad/escritura incierta.
U04–U06 evitan promesas imposibles; U07–U09 evitan pérdida/omisión; U12–U15 corrigen
funciones utilizadas o ya operables. P2 puede esperar; para integrar releases, exigir la cobertura aplicable de
U20/U22 o gates equivalentes, sin bloquear experimentación visual. U26–U31 siguen P1: adelantarlos en paralelo
si se confirma tracking activo/atraso/incumplimiento o caída sin diagnóstico.
Las fases no obligan a esperar refactors para atender operación.

| Dependencia | Motivo |
|---|---|
| U01 → U02 | Recuperación no reutiliza autorización vulnerable |
| U10 → U11 → U16 | Contrato de errores antes de extraer DTO final |
| U02/U10 → U17 | Estabilizar action antes de constantes |
| U04/U05/U06 → U18/U20 | Reglas finales antes de primitivas/tests de exhaustividad |
| U11 → U19 | No mezclar Result y evolución RPC |
| U12 → U23 | Resolver origen antes de controlador Organizer |
| U26 → U27/U31 | Señales antes de automatizar recuperación |
| D1→U05; D2→ampliación U08; D3→U12 | Elecciones de producto/configuración |
| D4→U14; D5→lectura estricta U21; D6→U25 | Compatibilidad/consumidores |
| D7/D8→scheduler U27/U30/U31 | Responsables, capacidad y política |

**Paralelo permitido por archivos:** U13 (Luz renderer), U12 (origen Organizer),
U15 (Gallery) y U26 (CAPI) pueden prepararse independientemente. Confirmar diff
antes de ejecutar. U01/U02/U03/U10/U11 comparten project-onboarding.ts: aterrizar
secuencialmente repitiendo regresiones, no cinco ediciones simultáneas. U04–U06
comparten quote/order/request: acordar contrato e integrar secuencialmente aunque
preparen fixtures separados. U07–U09 pueden compartir correction/validadores;
U20/U28 loader; U14/U15 tests de galería. Revisar colisiones reales antes de repartir.
#312 requiere revisión específica con settings/SQL de #318; no arrastrarlo a este PR.

Implementar música/galería/sobre no bloquea retirar oferta imposible. #179 genérico
multirelease, #199 IA, migración de demos y retirada legacy no son parte de las
32 unidades y pueden esperar. #61 se verifica bajo su issue existente, no se crea
un correctivo duplicado ni se presume que su plazo pruebe incumplimiento actual.

## 6. Evaluación arquitectónica

| Frontera | Autoridad que conservar | Brecha y prueba |
|---|---|---|
| Catálogo → cotización | Identidad/variante/disponibilidad y pricing canónico | Demo ready no significa receta; U04–U06 verifican elegibilidad/soporte |
| Cotización → pedido | Request snapshot inmutable; cierre humano; order snapshot/total acordado | Rechazar alcance nuevo imposible sin recalcular evidencia histórica |
| Pedido → capabilities | Base/grants persistidos y pago o excepción auditada | Soporte × entitlement × payload; intención/snapshot no autorizan |
| Capabilities → onboarding | Definiciones por evento, filtrado efectivo, form_answers | U07/U09 preservan datos/canal; checkpoint parcial no publica |
| Onboarding → compiler | Corrección/RuntimeFacts, settings exactos y assets autorizados | U08/U16 estabilizan formato/DTO, sin reglas paralelas |
| Compiler → publicación | Schema/fingerprints/CAS/aprobación/media compensada | U02/U20/U21/U28 prueban fallos/coherencia sin fallback |

**1. Problemas estructurales principales.** Promesa comercial más amplia que
entrega; validaciones de formatos distintas entre captura y compilación; errores
convertidos en ausencia; resultados incompletos al coordinar BD/Storage; DTO/listas
repetidos y acciones que algunas pruebas no ejercitan; recuperación sin señales/
responsable acreditados. Son defectos de fronteras concretas, no prueba de que
Next, React o la separación template/Kit/runtime sean el problema.

**2. Complejidad necesaria y accidental.** Necesaria: distinguir intención,
contrato, dinero, permisos, hechos y publicación; release exacta y composición
propia; CAS/aprobación/snapshot; consentimiento servidor y leases/idempotencia;
compatibilidad con consumidores legacy. Accidental: constantes/primitivas iguales
copiadas, casts DTO, dispatch sin exhaustividad, strings SQL como discriminante,
null/[] ambiguos y harness desactualizado. CSS/composiciones distintos son identidad,
no deuda por sí mismos; no convertirlos en un Hero universal.

**3. Fuentes de verdad.** Duplicación accidental: origen RSVP, política Maps, DTO,
constantes/contactos y listas de releases. Catálogo/receta/manifest/grants expresan
dimensiones diferentes: deben cruzarse, no fusionarse. Request snapshot, order
snapshot, orders.total y ledger tienen autoridad distinta por diseño. Form_answers,
proyección y compiled config tampoco deben convertirse en tres editores. Documentar
dueño y comprobar coherencia evita otra fuente editable o persistencia paralela.

**4. Simplificaciones que reducen trabajo de templates.** Guía de alta comprobada
por tests de exports existentes, DTO compartido, normalizadores usados en captura
y salida, helpers de invariantes idénticas con consumidores reales. Un cliente
adicional requiere solo datos/settings/assets; una release nueva seguirá requiriendo
schema/compiler/conexiones explícitas y revisión. Mantener ese cierre evita prometer
capabilities por mera presencia en Kit. No autorregistro, plugins ni motor visual.

**5. Contratos automáticos.** Matriz diseño/evento/variante/addon/receta U04–U06;
preservación/idempotencia answers U07; Maps/canal U08/U09; DTO U16; estados de
release/desconocida U20; coherencia factual U21; autorización/errores/retry de actions
U01–U03/U10/U11; modal U15; regresiones existentes de fingerprint/CAS/históricos;
leases/consentimiento/UUID U27/U31. Usar suites actuales, no otro sistema validador.

**6. Conservar sin rediseño.** Lifecycle generate→preview→approve→publish,
compiler canónico y compilers de release, publicación con paths opacos/compensación,
lookup exacto/imports literales, CSS/composición local, Kit donde hay equivalencia,
pricing/evidencia/grants/pagos separados, consentimiento servidor/outbox y ruta por
project_mode. Shared mantiene su gramática histórica; Basic/Editorial conservan
consumidores mientras no exista evidencia/decisión de retiro. Las reparaciones
focales no autorizan reescribir esos componentes completos.

**7. Reconstrucción.** No existe evidencia suficiente para reconstrucción parcial
de un subsistema ni total. Sí para correcciones/extracciones locales con aceptación.
Revisar conclusión solo si una unidad no resuelve su prueba sin romper contratos o
si mediciones tras U16/U18/U20/U22 muestran coste persistente de alta. En ese caso,
registrar evidencia y decisión ADR/OpenSpec antes de ampliar alcance.

## 7. Roadmap, tandas y condiciones por nivel

Las fases agrupan resultados del backlog total; no son tandas obligatorias ni
barreras temporales. Se conservan las 32 fichas, prioridades y trazabilidad de §3–§4.
No se propone ejecutar las 32 unidades simultáneamente ni abrir sus issues ahora.

| Fase del backlog | Unidades | Salida verificable |
|---|---|---|
| 1 — Integridad y seguridad | U01–U03, U10/U11; confirmar U25/#61 | Recibos protegidos, fallos no aparentan vacío/éxito, retry/límites probados, permisos revisados |
| 2 — Consistencia comercial y funcional | U04–U09, U12–U15 | Oferta/cierre entregables, texto/mapa/canal preservados, hosts Luz/modal correctos, histórico compatible |
| 3 — Mantenibilidad | U16–U24 | DTO/reglas sin copias, alta probada, harness reproducible; gates proporcionales al contrato extendido |
| 4 — Confiabilidad operacional | U26–U32; verificaciones desde fase 1 | Causas/latido/edad, recuperación local y owner de alertas, retención/restore confirmados |

### Primera tanda propuesta y trabajo posterior

| Horizonte | Unidades / alcance | Secuencia y condición |
|---|---|---|
| Primera tanda — protección y recuperación | U01 → U02 | Aceptar protección de comprobantes antes de integrar recuperación; comparten action/Storage |
| Primera tanda — coherencia comercial | U04 → U05 → U06 | Orden de integración propuesto por archivos compartidos, no dependencia dura nueva. Acordar frontera catálogo/receta/quote/order/request y repetir regresiones tras cada paso |
| Prioridades tempranas coordinadas | U03, U10 → U11 | Mantienen P1 y fase 1. Reservar el siguiente turno sobre la action tras U02; U03 antes de U10/U11 como orden propuesto. Evitar ediciones simultáneas con U01/U02; no posponerlas detrás de mantenibilidad |
| Trabajo posterior funcional | U07–U09, U12–U15 | Programar tras revisar resultados de la primera tanda; conservar dependencias y coordinación de §5 y fichas |
| Trabajo posterior de mantenibilidad | U16–U24 | Seleccionar según contrato a extender, sin exigir terminar todo P2; U23 solo si se demuestra beneficio |
| Trabajo sujeto a verificación operacional | U25–U32 y #61 | Verificar desde fase 1 con autorización independiente; U32 conserva P2. Adelantar corrección si se confirma problema activo, respetando dependencias |

Las dos líneas de la primera tanda (U01/U02 y U04–U06) pueden desarrollarse
independientemente en ramas aisladas, previa comprobación de sus diffs. Dentro de
cada línea se integra secuencialmente. Fixtures comerciales pueden prepararse por
separado; no editar quote/order/request en tres ramas a la vez. U03/U10/U11 pueden
preparar escenarios y pruebas mientras esperan su turno de integración sobre
`project-onboarding.ts`. El paralelismo adicional de §5 expresa posibilidad técnica,
no asignación inmediata: no añade U12/U13/U15/U26 a esta primera tanda por defecto.

D1 condiciona la política de captación pending de U05, no preparar el rechazo de
cierre imposible. Las demás decisiones D2–D8 y verificaciones de §8 condicionan
los tramos indicados en §5 y en sus fichas. No ejecutar un tramo que dependa de una
decisión sin resolver; avanzar con los independientes. Un incidente confirmado
permite adelantar su correctivo fuera de su fase, con evidencia y alcance registrados;
no cambia automáticamente la severidad ni autoriza operar sistemas alojados.

### Puerta de estabilidad para ampliar templates

**Regla principal: podemos seguir diseñando mientras estabilizamos, pero no debemos
vender ni publicar capacidades sin las garantías correspondientes.** Hay tres niveles:

#### A. Experimentación y desarrollo visual

Se permite continuar creando demos, investigando componentes y trabajando con el
Invitation Kit en ramas aisladas. No exige resolver todo el backlog, ni completar
U01–U32 o la puerta comercial. Condiciones:

- Sin habilitar ventas ni modificar producción o invitaciones publicadas.
- Sin introducir sistemas nuevos de configuración, persistencia o arquitectura.
- Respetar los contratos y prácticas de diseño vigentes, la composición propia del
  template y las variantes cerradas del Kit; usar datos sintéticos autorizados.
- Una demo o componente experimental no acredita una release integrable, vendible
  ni publicable. Para avanzar a esos niveles se aplican B y C.

#### B. Integración de nuevas releases

La integración exige contratos explícitos de la release exacta, schemas, compiler,
manifests y conexiones correspondientes en las fronteras existentes. Comprobar
compatibilidad, rechazo de releases desconocidas, históricos y ausencia de cambios
accidentales en snapshots, defaults y consumidores publicados. No crear otro registry,
fallback a latest ni sistema de configuración.

Los requisitos son proporcionales a las capacidades introducidas: una nueva captura
prueba captura→persistencia→proyección→compiler→render/omisión; un cambio del Kit
prueba sus consumidores; una capability nueva verifica soporte y gates. Aplicar
U20/U22 o gates equivalentes demostrados a las fronteras afectadas, sin exigir
completar esas unidades globales ni toda la deuda ajena a la release. U16 conviene
antes de ampliar onboarding; no bloquea una release sin nueva captura.

Cada cambio pasa baseline y pruebas locales de integración/E2E cuando corresponda,
con QA visual a 320/390/768/1440, teclado/foco, reduced motion, nombres largos,
media representativa y opcionales vacíos. Si un defecto abierto impide demostrar
seguridad, integridad o compatibilidad en esa superficie, resolverlo antes de
integrar. Integrar código no habilita ventas ni publicación por sí solo.

#### C. Habilitación comercial y publicación

Antes de vender o publicar una capacidad, demostrar coherencia ejecutable entre
catálogo, cotización, pedido, grants, captura, compiler y entrega de la release exacta:

1. U04–U06 cubren la oferta/cierre aplicable; familias pending y addons sin soporte
   siguen fuera de venta. U07–U09 deben estar resueltos donde su captura esté afectada:
   nada aceptado desaparece silenciosamente. Snapshots históricos no autorizan.
2. Conservar controles de seguridad, permisos e integridad: aceptación de U01/U02/
   U03/U10/U11 en los flujos afectados, aislamiento de proyectos, assets autorizados
   y compatibilidad histórica. Ningún P0 confirmado pendiente en la superficie;
   revisar #61 y riesgo de recibos cuando sean aplicables. Pruebas locales no
   acreditan seguridad productiva.
3. U12–U15 aceptados donde haya consumidores: hosts antes de entrega Luz, gate/foco
   si galería está operativa. Completar B y probar el journey afectado: caso válido,
   rechazo temprano, guardado/reanudación, generate→preview→approve→publish,
   corrección/reaprobación y preservación de publicación anterior.
4. Owner operativo, deploy/esquema compatibles y recuperación de flujos activos
   comprobados en el entorno objetivo. CAPI activa exige U26/U27/U31; si está apagada,
   documentarlo y mantenerla apagada hasta su gate. Retención U30 resuelta o tarea
   externa acreditada, backups/restore y revocación confirmados; RPO/RTO acordados
   para la operación afectada. Verificaciones de §8 con autorización independiente.
5. Baseline, integración local y E2E afectados verdes; aceptación humana y evidencia
   del entorno objetivo separadas de CI. Ready de Vercel no prueba contenido/RSVP.
   Despliegues, habilitación comercial y publicaciones requieren autoridad propia;
   este PR documental no la concede ni habilita Luz o nuevos addons.

No se exige terminar U17/U18/U19/U21/U23/U24/U32 si no bloquean el contrato a
extender. El propietario acepta residuales explícitos; diagnóstico integrado no
significa corrección aceptada ni epic completo.

**Prevenir nueva deuda:** cada release añade matriz de entrega y negativos antes
de venta; cada campo prueba captura→persistencia→proyección→render/omisión; cada
action prueba error/retry; cada cambio Kit repite históricos y QA; cada job declara
owner, señal, capacidad, política y recuperación. OpenSpec/ADR deciden comportamiento,
issue delimita unidad y PR registra evidencia. Extender CI con gates focales
aprobados, sin campaña masiva de tests redundantes como requisito universal.

## 8. Confirmaciones operacionales pendientes

Las verificaciones de riesgos operacionales pueden comenzar desde la fase 1,
aunque las mejoras de observabilidad estén agrupadas en fase 4. Priorizar el estado
efectivo de CAPI y recuperación, backlog y antigüedad de eventos pendientes,
ejecución de retención/reconciliación y disponibilidad de respaldos/procedimientos
de restauración. No esperar a implementar observabilidad para comprobar riesgos.
Si se confirma un problema operativo activo, adelantar su corrección independientemente
de la fase asignada, conservando dependencias, evidencia y autorización aplicable.

No ejecutadas ni autorizadas por este PR: cualquier comprobación que involucre
sistemas alojados requiere autorización independiente, incluso si es solo lectura.
Durante este PR no se consultan datos productivos ni se modifica configuración.
Solicitar, una vez autorizado el alcance, comprobaciones agregadas y
redactadas al responsable; no copiar secretos/tokens/nombres/contactos/paths privados.

| Riesgo | Confirmación / responsable propuesto | Consecuencia |
|---|---|---|
| Recibos ya ausentes o UUID accesible | Operación autorizada compara metadata/objeto en alcance revisado; restore de archivos | Incidente activo/pérdida extensa puede justificar P0/U01–U02 urgente |
| #61 abierto con fecha pasada | Backend compara grants/RLS efectivos, migraciones y deploy; no inferir proveedor desde título | Exposición real exige contención/reclasificación, dentro de #61 |
| Pedidos de extras/diseños sin receta | Propietario revisa acuerdos/entrega en privado | Adelantar U04–U06 y decidir regularización/comunicación, sin automatizarla |
| CAPI efectiva, edad y demanda | Operación verifica presencia/coherencia env sin valores; agregados de backlog/último cron/inmediato | Edad próxima a 7 días adelanta U26/U27/U31 |
| Retención/reconciliación externa | Owner, scheduler, última ejecución/resultado y discrepancias agregadas | Tarea acreditada reduce cambio; ausencia confirmada acelera U30/U31 |
| Backups/restore BD y Storage | Cobertura/retención, ensayo aislado, RPO/RTO y responsable | No asumir backup BD restaura objetos; recuperación sigue Por confirmar |
| Muro y consumidores legacy | Dueño confirma Astro externo, uso/volumen/políticas | D6 antes de cambiar INSERT; no borrar por ausencia en src |
| Roles/JWT/revocación y carrera Storage | Garantía requerida, prueba local JWT previo/rotación durante operación | Brecha de cobertura, no escalada demostrada; decidir antes de otro fix |
| #318 y eventual #312 | Operador compara ledger y SHA de deploy sin push linked | Merge no acredita aplicación; no habilitar selector/receta incompatible |
| Rendimiento/plan/límites proveedor | Base medible, costos/muestra o evidencia externa | Ajustar U32/capacidad sin inventar lentitud ni contratar por hipótesis |

## 9. Decisiones pendientes del propietario

| ID | Decisión | Recomendación mínima / dependencia |
|---|---|---|
| D0 | Aprobar unidades, prioridad y tramos existentes | Crear después solo candidatos aceptados; no cerrar epic ahora |
| D1 | ¿Captar consultas de diseños pending? | U05: permitir consulta explícitamente pendiente si se desea; impedir cierre como entrega disponible |
| D2 | ¿Maps corto admitido en release o rechazado temprano? | U08: nunca descarte silencioso; revisar schema/seguridad/compatibilidad |
| D3 | ¿Qué hacer sin origen RSVP público válido? | U12: error corregible en vez de localhost; verificar configuración primero |
| D4 | Compatibilidad del gate de galería histórica | U14/#178: inventario autorizado, preservar entregas válidas sin migración automática |
| D5 | ¿Refinamiento factual solo salida o también lectura? | U21: nueva salida primero hasta confirmar compatibilidad histórica |
| D6 | Uso/futuro del muro legado | U25: cerrar escritura solo si retiro confirmado; sin borrar tabla/datos |
| D7 | Owner/canal/umbrales/plan/scheduler operativo | U27/U30/U31: verificar tareas externas antes de añadir job; umbrales #325 no son SLO aprobados |
| D8 | Retención y recuperación, RPO/RTO | U30/puerta operativa: política aprobada antes de automatizar borrados o restore |

No se decide habilitar Luz, ampliar addons, retirar Shared/legacy ni resolver #312.
Si una elección modifica producto/arquitectura, registrarla en contrato vigente
antes de implementar. Este PR presenta la lista para aprobación, no pide permiso
para mutar producción ni publicar datos de eventos.

## 10. Validación de esta consolidación

Se leyeron los seis informes, epic, PR y backlog actuales; contraste focal de receta,
compiler/settings, action tokenizada, renderer Luz, assets y catálogo sobre el SHA
indicado. No es séptima auditoría exhaustiva ni repetición de todos los defectos.
No se añadieron fixtures ni código productivo. Resultados propios de este worktree:

| Comando / comprobación | Resultado |
|---|---|
| `pnpm install --frozen-lockfile --offline` | Correcto; pnpm 11.22.0, lockfile sin cambios |
| `pnpm lint` | Exit 0; 0 errores, 13 advertencias existentes |
| `pnpm typecheck` | Exit 0 |
| `pnpm test` | Exit 0; 199 archivos, 1.563 pruebas correctas |
| `pnpm build` | Exit 0; compilación, tipos y generación de rutas correctos |
| Comprobación Python de fichas y enlaces relativos | 32 IDs únicos, 21 P1/11 P2; enlaces locales existentes |
| `git diff --check` | Correcto |

Integración/E2E no se ejecutan para esta entrega solo Markdown; siguen siendo
requisitos de los correctivos. No se reutilizan las cifras antiguas de las seis
auditorías como resultados de este main actualizado. Baseline verde no valida
operación alojada, defectos reparados ni aceptación visual.

### Revisión documental del PR #332 — 2026-11-04

Se revisaron el estado abierto del PR y el epic #319; se trabajó en su rama
`codex/319-stabilization-plan`, worktree limpio, preservando el checkout original.
Sin repetir auditorías ni cambiar conclusiones: solo resumen ejecutivo, secuencia,
tandas, puerta de tres niveles y anticipación de verificaciones operacionales.

- Comprobación Python contra el commit anterior: inventario de §3 y 32 fichas de
  §4 idénticos, incluidos referencias, dependencias y prioridades (21 P1/11 P2);
  enlaces relativos existentes.
- `git diff --check`: correcto; único archivo modificado, este Markdown.
- `pnpm lint`: exit 0; 0 errores y 13 advertencias existentes.
- `pnpm typecheck`: exit 0.
- `pnpm test`: exit 0; 199 archivos y 1.563 pruebas correctas.
- `pnpm build`: exit 0.

Integración/E2E no ejecutados: ajuste exclusivamente documental, sin cambios de
runtime, SQL, RLS, Storage, dependencias o entorno. No se consultaron sistemas
alojados ni se modificó producción/configuración. No se crearon correctivos,
no se cerró el epic y no se hizo merge.
