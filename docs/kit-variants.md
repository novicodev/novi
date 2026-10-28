# Variantes de componentes del Kit

Implementación de #307; decisión en [ADR-0033](adr/0033-closed-kit-component-variants.md).
El runtime sigue siendo responsable de datos, assets autorizados, capacidades,
aprobación y publicación. Este patrón comparte vistas con contratos pequeños.

## Responsabilidades y recetas actuales

| Componente | Variantes | Rosa @1 | XV romántico @1 |
| --- | --- | --- | --- |
| Hero | `centered-artwork`, `split-portrait` | centered sin foto; split con foto | centered; retrato fuera del Hero |
| Countdown | `classic`, `editorial` | classic por defecto | classic por defecto |

`kit/variants.ts` registra el vocabulario con Zod y deriva los tipos TypeScript.
`resolveComponentVariant` rechaza valores desconocidos o ausentes y variantes
fuera de la allowlist del consumidor. No escoge otro valor tras un error.
`resolveHeroVariant` ejecuta únicamente la condición cerrada `withPortrait` de la
receta y rechaza split sin retrato. Una receta no es un motor de reglas.

Cada release exporta su receta histórica desde `v1/presentation.ts`; el manifest
la declara en `components` y `project.ts` la resuelve para props efímeras. No se
lee un default mutable desde el renderer, ni se añade selección al snapshot.
Las pruebas comparan HTML anterior (normalizando solo equivalencias conocidas de
Intl dentro de `<time>`), documentos y hashes antes/después, y simulan
un manifest futuro para comprobar independencia de la proyección histórica.

## Hero

`HeroProps` discrimina por `variant`: split requiere un `HeroPortrait`; centered
no acepta retrato. El Kit conserva el marcado común, orden de lectura, asociación
`aria-labelledby`, tratamiento histórico de nombres largos y enlace de avance.
La foto usa media ya resuelta por la plataforma, nunca busca assets ni autoriza
URLs. El foco solo acepta center/top/bottom y también se valida en runtime.

El template pasa contenido textual, fecha formateada y enlace a un ancla local.
Puede añadir decoración mediante un único punto de composición, definido en
código. El mapa `HeroClasses` cubre elementos conocidos, sin `style` libre,
`children` general ni múltiples props para márgenes, colores o animaciones.

Rosa conserva el SVG como background y su retrato en arco. XV conserva el `<img>`
decorativo, halo localizado y retrato posterior. El CSS existente decide el grid,
la composición móvil y los detalles tipográficos. No se mueven reglas de estos
templates a un stylesheet genérico. La ausencia de foto conserva la composición
histórica; un fallo de red conserva superficie y contenido, sin cambiar variante.

## Countdown

La vista compartida vive junto a `useCountdown`; los adaptadores locales validan
soporte y aportan una clase de release. Classic conserva los cuatro grupos y el
CSS anterior. Editorial separa días y una fila secundaria horas/minutos/segundos;
su CSS Module usa `--novi-countdown-display`, definido localmente por cada template,
e hereda color y fuente del contexto. No tiene animaciones ni interacción.

Un target ausente/inválido se omite; SSR conserva guiones hasta hidratación y un
evento vencido conserva ceros. `aria-live="off"` evita anuncios cada segundo.
La fecha completa permanece en la sección. El template sigue comprobando
`capabilities.countdown`: elegir una variante no concede permisos.

La variante editorial se demuestra mediante los mismos adaptadores en fixtures.
No hay selección administrativa ni modificación del default publicado. El primitive
histórico de Shared no cambia, ya que tiene otra semántica de anuncio y expiración.

## Añadir una variante

1. Confirmar que la diferencia es de composición y que cabe en este contrato.
   Si exige reconstruir la sección con muchos parámetros, mantener otra pieza local.
2. Añadir el literal al schema del componente y su implementación en el Kit.
   Usar una unión discriminada si necesita datos adicionales obligatorios.
3. Declarar soporte en la receta de la release consumidora. No tocar defaults
   históricos. Una variante de Hero debe tener el CSS local que materialice esa
   composición; no basta con añadir su nombre a una lista.
4. Probar rechazo de variantes no soportadas, opcionales, media, textos largos,
   cuatro anchos, a11y, reduced motion y comparación con defaults existentes.
5. Si cambia de forma incompatible una receta publicada, crear otra versión del
   mismo template. No modificar snapshots ni ampliar el registro central runtime
   para representar una nueva variante de un componente.

El futuro punto de integración del operador es el flujo existente de settings
privados revisionados. Exponer allí una selección requerirá un cambio separado
que incluya validación por release, representación explícita en el documento y
frescura/aprobación. Cambiar un manifest a posteriori no debe reinterpretar
snapshots antiguos. No se implementa ese flujo en #307.

## QA reproducible

`node scripts/qa/kit-variants.mjs /tmp/novi-kit-qa` usa las fuentes sintéticas,
compiler, proyección, vistas y CSS reales a través del Vite ya instalado con
Vitest. No añade una ruta Next ni consulta base de datos. Fija el reloj, espera
fuentes/media y genera 32 capturas de defaults y ocho de editorial a
320/390/768/1440. Comprueba overflow y motion. La selección editorial ocurre solo
en este harness, sustituyendo el contador por su adaptador real.

`--baseline` omite editorial para ejecutar el mismo harness contra un checkout
anterior. Los E2E de Next en build de producción comprueban por separado
hidratación, preview/publicación, teclado, reduced motion, no-JS y fallbacks.
Ver [evidencia y resultados](qa/issue-307/README.md).

## Selección operativa de Countdown (#310)

Rosa y XV v1 permiten persistir `countdownVariant` en los settings privados del
proyecto mediante el panel y CAS existentes. La elección explícita se compila en
`design`, participa en los fingerprints y se proyecta desde el artefacto aprobado.
Su ausencia sigue resolviendo `classic` sin reescribir documentos históricos.
Esto extiende la limitación operativa inicial de ADR-0033 únicamente para
Countdown; Hero conserva su receta histórica y no tiene selector.

Contrato, extensión a otra release y rollback:
[guía de #310](qa/issue-310/README.md).
