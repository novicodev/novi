# #324 — Invitation Kit, templates y compatibilidad

Auditoría de diagnóstico del 2026-11-03. Base: `origin/main`
`feb5abd5f07f41fe1eaf34c725999c5b8cbdc6de`, commit del 2026-11-03
12:10:12 -05:00; ref actualizado con `git fetch origin`. No se modifica código
productivo, DB, snapshots, assets de releases ni configuración de despliegue.
Solo fuentes y fixtures locales; no se consultaron datos alojados.

## Dictamen

La separación template/Kit/runtime es viable y ya tiene reutilización concreta.
Un cliente adicional de Rosa/XV no requiere código. Una **release nueva** sí exige
varias conexiones explícitas, pruebas y despliegue: el registry por sí solo no la
hace comercialmente utilizable. Mantener este cierre es preferible a volver a un
renderer de layouts arbitrarios (#133, ADR-0031 y ADR-0033).

Se reproduce una pérdida visual de anfitriones en Luz (P1), persiste deuda de
galería/modal (P1, conocida) y hay mejoras P2 de coherencia de documentos,
reproducibilidad visual y checklist de alta. No se encontró un P0 en la superficie
inspeccionada; esto no constituye una auditoría de seguridad integral.

## Fuentes y cambios todavía en revisión

Se leyeron #324, epic #319, decisión #133, `AGENTS.md`, skill local
`invitation-design` y adapter Novi, referencias facts/component-strategy/
implementation/visual-review/qa, `docs/invitation-architecture.md`, ADR-0031/0033,
`openspec/changes/template-consolidation/proposal.md`, guías de capacidades y Kit.
Se contrastaron compiler, schemas, manifests, proyecciones, assets, loader,
acciones, lifecycle y publicación; el inventario de biblioteca no se usó como
autoridad de capabilities ni como dirección creativa.

PRs abiertos al inspeccionar:

- [#318](https://github.com/novicodev/novi/pull/318), SHA
  `c07ed70fea92f373066397d5de12604e5c7f39bf`: conecta Primera Comunión/Luz al
  onboarding y lifecycle existentes, agrega WhatsApp desde facts y literal
  `first-communion` preservando lectura `other`. Se inspeccionaron archivos y diff
  relevante; la validación que describe su autor no se repitió aquí. No modifica
  `Luz/Invitation.tsx`, por lo que no resuelve F1.
- [#312](https://github.com/novicodev/novi/pull/312), SHA
  `ab09996efa8d124379ae47c95989690fd39ffee1`: selección de Countdown por proyecto,
  documento/fingerprint/CAS y migración. En la base auditada solo hay variantes
  en código/harness. No abrir otro trabajo para ese selector.
- #326–#330 son auditorías de otros dominios; no reparan estas superficies.
  Los límites de publicación/onboarding se coordinan con #321/PR #328.

No se infiere estado de producción de estos PRs ni de notas históricas de DB.

## Matriz de capacidades comprobadas

“Sí” requiere camino ejecutable, no solo un componente o un literal de manifest.
Countdown depende de payload; personalización de grant y token válido; WhatsApp
de permiso y teléfono normalizado; RSVP Novi de `noviRsvp` + `guestManagement`.

| Release | Alta operativa en main | Countdown | Invitado / WhatsApp / RSVP Novi | Media / ubicación / transporte | Límites |
| --- | --- | --- | --- | --- | --- |
| `rosa-ceremonial@1` | Sí, receta confirmada + settings privados | Classic; editorial solo código | Sí / sí / sí, canales exclusivos | 0–1 hero consentido; Maps permitido en momentos; sin transporte | XV, Bogotá; recepción obligatoria y ceremonia opcional; sin galería/audio/sobre animado |
| `xv-romantico@1` | Sí, receta propia | Classic; editorial solo código | Sí / sí / sí, canales exclusivos | 0–1 hero; Maps; transporte estructurado opcional validado | XV, Bogotá; mismos dos momentos; sin galería/audio/sobre animado |
| `luz-de-gracia@1` | No; registry `selectable:false`, receta pendiente | Sí, adaptador local | Sí en contrato/proyección / **sin fuente WhatsApp en compiler main** / sí en contrato/render | Sin media de cliente; artwork versionado; 1–2 momentos y Maps; sin transporte | `other` en main; demo sintética; #318 conecta operación y WhatsApp. Soporte RSVP en código no prueba journey operativo |
| `shared-runtime@1` | Sí, adapter histórico sin selección comercial | Sí, primitive histórico | Sí / sí / sin marker Novi de las otras releases | Hero/galería por assets; mapa según contrato/representación; sin transporte estructurado | Brief requerido; composición propia histórica; galería parcial, no addon plenamente habilitado |

Fuentes: `runtime/registry.ts`, `productionSettings.ts`, `compileRuntimeConfig.ts`,
`capabilities.ts`, `compiler/canonical.ts`; `templates/*/v1/{manifest,schema,compile,
project,Invitation}.tsx?`; `kit/rsvp/contract.ts` y actions. Shared no tiene un
manifest independiente; no se inventa uno en esta auditoría. Basic/Editorial están
en `legacy/`, con otro contrato y consumidores históricos documentados: no se
consultaron consumidores alojados actuales ni se propone eliminarlos.

Música, galería, sobre y registry de regalos no quedan autorizados por existir
en el Kit. `actions.ts:216` rechaza behaviors no soportados por Rosa/XV antes de
compilar. Los compilers de bajo nivel pueden omitir addons no implementados:
no deben convertirse en otro endpoint público que evada ese gate.

## Recorrido real para incorporar una release

Se recorrieron Rosa, XV y Luz en sus directorios `v1`; no se creó una release.

1. Cerrar vertical, hechos públicos, opcionales, capability/payload y fallback;
   mantener identidad/assets del cliente fuera del diseño reutilizable.
2. Crear manifest, schema, compiler y project. Rosa/XV consumen facts y helpers
   canónicos; Luz usa su fuente explícita validada mientras #318 añade answers.
3. Implementar Invitation/CSS y presentation; añadir componentes locales solo
   donde exista responsabilidad visual o funcional propia.
4. Incorporar artwork/fuentes/licencias/procedencia en
   `public/invitation-releases/<id>/vN/`; sin paths configurables desde clientes.
5. Registrar import literal y release exacta. Actualizar unions en authoredConfig,
   guards/types, despacho de render y `InvitationRuntime`; revisar el schema
   publicado y su barrera contra aceptar una authored release como legacy.
6. Añadir despacho del compiler y selección confiable en actions/settings; una
   entrada render-only como Luz demuestra que esos pasos son independientes.
7. Conectar catálogo/pedido/onboarding y validación de settings en DB mediante el
   flujo existente, con migración revisada cuando corresponda. Nunca derivar
   autorización de demo/slug/snapshot de solicitud.
8. Verificar loader, metadata, preview, aprobación/frescura y publicación/media
   compensada: conservar snapshot público durante edición y fallar cerrado.
9. Añadir fixtures A/B y reducido/abundante, negativos de schema/media/release,
   determinismo, aislamiento y regresión histórica; ejecutar gates y render QA.

Coste observable: alrededor de 8–9 módulos propios por diseño (incluidos fixtures,
presentation y CSS), más pruebas/assets; al menos 9 puntos centrales de revisión
(`registry`, `authoredConfig`, `types`, `schema`, `renderRuntimeConfig`,
`InvitationRuntime`, `compileRuntimeConfig`, `productionSettings`, `actions`), y
la conexión comercial/onboarding/SQL cuando cambia. No se midieron horas ni se
garantiza que todos esos archivos deban cambiar para cada release. El checklist
está disperso; el coste principal es verificar coherencia entre fronteras.

## Duplicación y límites

- **Útil:** CSS/artwork, ritmos, títulos, ornamentos y composición locales. Rosa
  divide el Hero con retrato; XV conserva retrato posterior; Luz no consume fotos.
  Convertirlos en un Hero universal con muchas props degradaría ADR-0033.
- **Reutilización real:** Hero/variantes tipadas, Countdown y cálculo temporal,
  Moments (Luz), RSVP Novi/hook, WhatsApp, guest, Reveal, narrativa/detalles y
  resolución de media. Shared conserva sus primitives y gramática histórica.
- **Coste evitable:** Rosa/XV repiten procedencia, límites de media, secuencia y
  comprobaciones similares; Luz repite parte pero con otras reglas. Extraer solo
  invariantes idénticas tras negativos por consumidor; no fusionar schemas de
  diseños ni crear otra plataforma de registros.
- **Acoplamiento comprobado:** la lista de releases reaparece en guards/unions y
  dispatchers; los contratos básicos de contenido se importan del archivo
  `invitationConfigV1.ts` de Shared. No hay dependencia del compiler de Rosa/XV
  hacia el compiler visual de otro template, pero el nombre/ubicación del contrato
  común hace menos obvia su frontera. Mejoras documentales antes de otro motor.

## Hallazgos

### F1 — P1 — Luz oculta anfitriones cuando no hay mensaje

**Hecho reproducido:** `luz-de-gracia/v1/Invitation.tsx:114` condiciona toda la
bienvenida a `narrativeBlocks.length > 0`; hosts se renderiza solo dentro (:124).
El compiler conserva `facts.hosts` aunque no exista `facts.message`. La reproducción
adjunta compila hosts sintéticos, confirma que permanecen en JSON y que faltan en
el HTML real de `InvitationRuntime`. Rosa y XV ya usan hosts **o** narrativa.

**Impacto:** datos confirmados de las personas que invitan desaparecen de una
invitación válida; será alcanzable operativamente al integrar #318. No se afirma
afectación de clientes existentes. **Corrección mínima:** predicado de bienvenida
por hosts o narrativa y ancla coherente; probar hosts-only, message-only, ambos y
ninguno en SSR/render, anchos y sin espacios vacíos. No requiere cambiar runtime.

### F2 — P1 — Galería de Shared con gate incompleto y modal sin gestión de foco

**Hecho por código:** `shared-runtime/v1/Invitation.tsx:71,168` monta Gallery por
assets del rol, sin capability específica. `kit/primitives/Gallery.tsx:14–28`
solo registra Escape y click; declara `aria-modal=true` sin foco inicial, trap,
retorno al disparador ni inert del fondo. No tiene navegación de imágenes.
La deuda ya está reconocida en `docs/template-capabilities.md`, fila #178.

**Impacto:** tener assets habilita una experiencia parcial que no constituye un
addon comercial validado; usuarios de teclado no reciben el comportamiento
esperado de modal. No se demuestra aquí fuga de media ni una venta incorrecta.
**Corrección mínima:** coordinar con #178 un solo consumidor, gate comercial
explícito conservando compatibilidad histórica, y reparar el diálogo del Kit.
Faltan prueba de teclado/apertura/Escape/retorno, touch y entitlement negativo;
esta auditoría no ejecutó una galería interactiva en navegador. No duplicar #178.

### F3 — P2 — El schema de Luz no valida coherencia de las dos vistas factuales

**Hecho reproducido:** `luz-de-gracia/v1/schema.ts:34,51` valida tipos y secuencia,
pero acepta cambiar `publicFacts.event.startsAt` y venue sin cambiar los momentos.
La reproducción pasa `LuzPublishedSchema` con enero de 2028 y otro lugar, mientras
el itinerario sigue en mayo de 2027. Header/countdown usan publicFacts; Moments
usa content. **No** se observó que `compileLuz` genere esa inconsistencia ni se
demostró un camino externo que eluda compilación/fingerprint.

**Impacto:** falta una defensa contra futuros errores del adapter, migración o
autoría interna; `.strict()` solo rechaza claves extras, no relaciones semánticas.
**Corrección mínima:** refinamiento por release entre evento/momento principal y
tests negativos de fecha/venue; revisar equivalencia en Rosa/XV por separado sin
reescribir documentos antiguos automáticamente. Clasificado P2 por su alcance
preventivo y ausencia de una ruta productiva reproducida.

### F4 — P2 — Harness visual del Kit no es reproducible sin adaptación

**Hecho ejecutado:** `node scripts/qa/kit-variants.mjs /tmp/novi-324-kit-qa` falla
con `ReferenceError: process is not defined` en `next/navigation`, antes de h1.
La dependencia transitiva procede del RSVP actual. Una copia temporal con defines
y `window.process.env` produjo 22 PNGs pero terminó por timeout, sin
`measurements.json`; no es un pase de sus 40 comprobaciones. Se eliminó la copia.

**Impacto:** las instrucciones de QA de `docs/kit-variants.md` no verifican hoy la
matriz anunciada desde un checkout limpio; CI unitario no detecta esa deriva.
**Corrección mínima:** adaptar el harness al consumidor real o aislar explícitamente
la dependencia Next y añadir smoke del harness. Conservar fixtures/reloj. No
reemplazar una prueba de integración de Next con mocks de comportamiento RSVP.

### F5 — P2 — Alta y compatibilidad dependen de un checklist manual distribuido

**Hecho por recorrido:** registry permite render-only y authoredConfig acepta Luz,
pero `compileRuntimeConfig` y `productionSettings` solo conectan Rosa/XV/Shared.
Es intencional para #314, no un bug de publicación; #318 lo conecta. No existe
una única comprobación que exprese renderable vs compilable vs seleccionable vs
operable para cada release. Las pruebas actuales cubren muchos casos concretos.

**Impacto:** riesgo de confundir alta técnica con oferta comercial al añadir otro
template. **Corrección mínima:** checklist/tablas de pruebas de fronteras usando
los exports existentes y estados explícitos; sin autorregistro ni segundo registry.

## Versionado, assets y fallbacks

Registry usa imports literales y lookup `key@version`; unknown/v2 falla cerrado.
Unions estrictos separan assets privados por assetId de públicos por path opaco.
Loader lee `published_invitations`, exige project_mode, schema, slug y release;
guest se resuelve por token y slug, fuera del snapshot. Publicación vuelve a validar
el documento y transforma assets; lifecycle compara fingerprint del artefacto.

Los archivos de `public/invitation-releases` incluyen fuentes/licencias y notas de
procedencia (Rosa README, Luz ASSETS, XV evidencia #181). Se inspeccionó su
existencia; no se realizó una auditoría jurídica ni se contactaron destinos Maps.
Decoración/imagen fallida deja superficie y hechos; Countdown omitido no elimina
fecha y los controles sin payload no crean una acción activa.

Inmutabilidad de código/artwork sigue siendo una disciplina de release: un JSON y
su fingerprint no congelan los bytes de CSS/manifest/Kit servidos por otro deploy.
Hay regresiones históricas HTML/document/hash en `kit/historicalPresentation.test.tsx`
y snapshots A/B; no se ensayó un cambio incompatible v2 ni se alteró v1 para probarlo.
Es una **brecha de cobertura**, no evidencia de corrupción actual. Mantener v1,
introducir v2 ante incompatibilidad y revisar consumidores antiguos al tocar Kit.

## Render, demo y distancia comercial

Demo representativa: `/invitaciones/luz-de-gracia/demo`, build de producción local
en `127.0.0.1:3324`, fixtures ficticias. Cuatro anchos: 320/390/768/1440, HTTP 200,
sin overflow, fuentes cargadas, dos imágenes decodificadas, dos enlaces Maps,
ningún enlace wa.me y cero errores JavaScript de página. Los recursos de la
demo cargaron sin fallos; al rechazar consentimiento, `/api/privacy` respondió
503 por no haber backend local de consentimiento configurado. Es una limitación
del entorno, no prueba del servicio productivo. Se inspeccionó
visualmente móvil/escritorio y fallo de imágenes. El primer Tab alcanza Rechazar
del consentimiento con outline solid; tras rechazarlo se activó la continuación
con Enter y se verificó `#luz-bienvenida` en los cuatro anchos. Se inspeccionaron
los href/target/rel de Maps sin navegar; no equivale a una auditoría total de foco.

Luz conserva identidad de arco, papel, olivo/oro y tipografía ceremonial, con
fecha monumental, pausas y momentos legibles. La demo aclara datos ficticios y
confirmación inactiva. Sin JS siguen presentes nombre, fecha, lugares y enlaces;
con imágenes abortadas el nombre sigue visible y no aparece overflow, aunque se
ven indicadores nativos de imagen rota. Reduced-motion se activó durante las
capturas; no se midió contraste exhaustivo ni se probó lector de pantalla.
Las duraciones locales de carga registradas en el JSON son observaciones de
loopback, no LCP/INP/CLS, medición móvil de red ni garantía de rendimiento público.

Rosa: captura de composición abundante con foto a 390 px inspeccionada, con retrato
en arco, jerarquía de nombre, bienvenida, fecha, momentos, lugar y cierre. Es
evidencia parcial del harness, no paridad de toda su matriz ni piloto real.

El catálogo contiene nueve familias; estar `ready` no significa que exista una
recipe productiva equivalente. Rosa tiene demo Astro externa y tres variantes
catalogadas frente a recipe Tul; se debe comparar el pedido exacto, no prometer
paridad de variantes por pertenecer a la misma familia. XV sigue `preparing`; Luz
es native/preparing y `requestEnabled:false`. Shared no es una familia comercial
nueva. El resto de demos independientes no se convierte automáticamente a React.
#318 reduce la distancia operativa de Luz; no acredita aceptación visual humana,
ventas habilitadas ni piloto en el entorno objetivo.

## Backlog delimitado y orden

1. F1: corregir hosts-only en Luz y cubrir las cuatro combinaciones; un renderer,
   sin schema/DB. Antes de entregar Luz operativamente; coordinar #318.
2. F2: dentro de #178, gate de galería y modal accesible en el Kit con un consumidor;
   separar la decisión de compatibilidad histórica de la reparación de foco.
3. F4: reparar y ejecutar el harness Kit; conservar comparación histórica y
   diferenciar cobertura de componentes de E2E de publicación.
4. F3: refinamientos semánticos de documentos con negativos por release; revisar
   compatibilidad antes de endurecer lectura de snapshots.
5. F5: checklist de alta y matriz de estados comprobable desde exports existentes.
   Extraer solo validaciones repetidas demostradas, manteniendo composición local.

Son propuestas para revisión; no se abrieron issues correctivos ni se implementaron
soluciones durante el diagnóstico. Ninguna requiere regresar al layout arbitrario.

## Validación y límites

- `pnpm install --frozen-lockfile`: correcto, pnpm 11.22.0, sin modificar lockfile.
- `pnpm lint`: exit 0, 13 warnings existentes, 0 errores.
- `pnpm typecheck`: exit 0.
- `pnpm test`: 197 archivos, 1.550 pruebas correctas.
- `pnpm build`: exit 0; repetido con URL loopback/clave sintética sin sesión para
  renderizar vía proxy. La primera navegación sin variables devolvió 500 por
  constructor de Supabase; no se usó `.env.local` ni credenciales alojadas.
- `pnpm exec vitest run --config docs/qa/issue-324/vitest.config.mts`: 2
  reproducciones diagnósticas correctas; afirman el comportamiento defectuoso
  actual, **no** aceptación de una reparación.
- `node docs/qa/issue-324/browser.mjs`: correcto tras reintento de Chromium con
  `--disable-dev-shm-usage`; un intento anterior terminó con Page crashed.
- Harness Kit original: fallo descrito en F4; adaptación temporal: cobertura parcial.
- Sin integration ni E2E de DB: no se cambió esa frontera ni se preparó un stack.
  No se repitió aprobación/publicación con DB ni se entregó validación productiva.

Evidencia reproducible, capturas y resultados:
[QA #324](../qa/issue-324/README.md). La revisión visual y las pruebas locales
no sustituyen aceptación de catálogo ni auditorías de los otros dominios del epic.
