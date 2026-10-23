# #307 — Hero compartido y variantes del Kit

Base: `421f4a5` de `origin/main`. Rama `codex/307-kit-variants` en un worktree
independiente. [Contrato y extensión](../../kit-variants.md) ·
[ADR-0033](../../adr/0033-closed-kit-component-variants.md).

## Resultado y dirección visual

El Hero comparte JSX equivalente sin homogeneizar las identidades. Rosa conserva
apertura centrada sin foto y composición con retrato en arco cuando hay foto;
XV conserva arte floral, halo, apertura centrada y retrato posterior. No se
modifican su narrativa, tipografías, colores, fotografía ni secuencia de secciones.
El criterio creativo es conservar dos aperturas de invitación ya definidas,
con un contrato de composición y sin convertirlas en una landing genérica.

Countdown conserva classic y añade editorial: días protagonistas, divisor y fila
secundaria de horas/minutos/segundos. En móvil el contador sigue a la fecha; en
pantallas amplias acompaña la fecha en su columna. Usa fuentes y tinta propias
de cada template. No añade animación ni elementos enfocables.

La proyección añade `presentation` solo a props en memoria. Los documentos,
compilers, schemas, settings, capabilities y fingerprints persistidos no cambian.
No se modifica el renderer de Shared ni legacy. No hay nuevas dependencias,
migraciones, publicación alojada o cambios a invitaciones de clientes.

## Comparación visual

Se ejecutó el mismo harness contra la versión anterior del Kit/templates
(`ab4040c`, cuyos archivos de Kit/templates coinciden con `421f4a5`) y contra la
implementación nueva. Reloj fijo `2026-10-22T12:00:00Z`, mismo Chromium, fuentes
locales e imágenes decodificadas. Ocho escenarios: dos templates × contenido
abundante/reducido × fotografía presente/ausente, en los cuatro anchos.

**32/32 PNG de defaults idénticos byte a byte**, sin máscaras, tolerancias o
exclusión de contadores. [Hashes antes/después](default-comparison.json).
La prueba HTML conserva ocho referencias capturadas antes de la extracción;
normaliza espacios finales de clases, orden de atributos del enlace y las
equivalencias conocidas de separadores de Intl dentro de etiquetas `<time>`.
Los hashes de documentos también permanecen idénticos.

El harness adicional inspeccionó ocho variantes editoriales: **40 comprobaciones
componente/ancho**, sin overflow, fuentes cargadas y sin animación de contador
tanto en modo normal como reduced motion. [Mediciones](measurements.json).
Todas las capturas editoriales se revisaron visualmente; la jerarquía difiere de
classic y no requiere cambiar superficies, tokens o narrativa del template.

| Presentación | 320 | 390 | 768 | 1440 |
| --- | --- | --- | --- | --- |
| Rosa editorial | [ver](rosa-editorial-320.png) | [ver](rosa-editorial-390.png) | [ver](rosa-editorial-768.png) | [ver](rosa-editorial-1440.png) |
| XV editorial | [ver](xv-editorial-320.png) | [ver](xv-editorial-390.png) | [ver](xv-editorial-768.png) | [ver](xv-editorial-1440.png) |

Defaults representativos: [Rosa con retrato](rosa-abundant-photo-390.png),
[Rosa sin retrato](rosa-abundant-no-photo-390.png),
[XV con retrato posterior](xv-abundant-photo-390.png) y
[XV con nombre largo](xv-reduced-photo-320.png).

## Pruebas y comandos

| Comando | Resultado |
| --- | --- |
| `pnpm lint` | Pass: 0 errores, 13 warnings existentes; ninguno en archivos nuevos/modificados |
| `pnpm typecheck` | Pass |
| `pnpm test --maxWorkers=2` | 191 archivos, 1.508 pruebas pass (incluye tres regresiones de ICU) |
| `pnpm build` | Pass, con variables del archivo local de pruebas inyectadas al proceso |
| `pnpm test:runtime-bundle` | Pass; preview sin módulos legacy, imports de releases conservados |
| `pnpm test:e2e e2e/rosa-release.spec.ts e2e/production-settings.spec.ts --workers=1 --output=/tmp/novi-307-baseline` | Baseline anterior: 4 pass |
| `pnpm test:e2e e2e/production-settings.spec.ts e2e/rosa-release.spec.ts e2e/shared-runtime-publication.spec.ts e2e/legacy-edit-publish.spec.ts --workers=1 --output=/tmp/novi-307-after` | 9 pass, sin reintentos; build de producción |
| `node scripts/qa/kit-variants.mjs /tmp/novi-307-components` | 40 comprobaciones pass; 32 defaults y 8 editoriales |
| `node /home/emflocar/Data/worktrees/novi-307/scripts/qa/kit-variants.mjs /tmp/novi-307-components-before --baseline` desde el checkout anterior | 32 comprobaciones de referencia pass |
| `git diff --check` | Pass |

Se siguió RED–GREEN para los contratos del Kit antes de integrarlos. La cobertura
incluye valores desconocidos/ausentes, variantes no soportadas, split sin foto,
foco inválido, opcionales, nombres largos, targets ausentes/inválidos, SSR,
expiración, defaults históricos y manifest futuro. El contenido de cada fixture
se compila con los compilers canónicos reales.

Los E2E existentes recorren el operador, preview privado, aprobación, publicación,
regeneración y aislamiento A/B. Comprueban teclado/foco, reduced motion, no-JS,
assets/fuentes bloqueados, anchos y conservación del snapshot durante edición.
También pasan los journeys de Shared, Basic y Editorial. Los screenshots que un
E2E de Shared regenera en su carpeta histórica se restauraron; no forman parte
del cambio.

Se utilizó exclusivamente el stack existente `novi-299-verification` en
`127.0.0.1:55345`, su guard de identidad y `.env.test.local`. Se arrancó el stack
con sus datos existentes y se ejecutó `pnpm seed:admin`; no se cargó `.env.local`,
no se hizo reset ni se aplicaron migraciones. No se repitió la suite completa de
integración DB porque no cambia ninguna frontera de DB/RLS/RPC/Storage; los
journeys de publicación sí usan los servicios locales reales.

## Límites

Editorial es una presentación disponible para código de release y fixtures;
los defaults de ambos `@1` siguen siendo classic. No hay selector del operador,
selección por cliente ni persistencia de variantes. Una futura configuración
operativa debe entrar por settings revisionados y el lifecycle existente, con
representación explícita y compatibilidad de documentos revisadas por separado.

Esta evidencia es local y sintética. No constituye despliegue, piloto productivo
ni aceptación comercial de una invitación de un cliente.

## Corrección del primer fallo de CI del PR #308

La ejecución [39874064244](https://github.com/novicodev/novi/actions/runs/39874064244)
pasó lint y tipos, pero falló en las ocho comparaciones de HTML histórico. El
runner usó Node 24.21.0 y datos ICU diferentes de Node 24.11.1 local. Intl cambió
`p.\u00a0m.` por `p. m.` y el separador de fecha/hora `16 de octubre, 5:00…` por
`16 de octubre a las 5:00…`. Se reprodujeron los ocho fallos localmente usando
exactamente Node 24.21.0, antes de corregir el test.

El comparador ahora normaliza solo esas equivalencias dentro del texto de
`<time>`. No normaliza el resto del contenido ni elimina fechas, horas o
atributos. Tres regresiones comprueban las equivalencias, conservan la detección
de cambios semánticos y protegen el texto fuera de `<time>`. Los once casos del
archivo histórico pasan con ambas versiones de Node. No se regeneraron
snapshots HTML, hashes, capturas ni archivos de producción.

Reproducción con la versión de CI, sin añadir dependencias al proyecto:

```sh
npm exec --yes --package=node@24.21.0 -- node node_modules/vitest/vitest.mjs run src/invitations/kit/historicalPresentation.test.tsx --maxWorkers=2
npm exec --yes --package=node@24.21.0 -- node node_modules/vitest/vitest.mjs run --maxWorkers=2
npm exec --yes --package=node@24.21.0 -- node node_modules/next/dist/bin/next build
```

La validación local usa además `pnpm test --maxWorkers=2`, `pnpm lint` y
`pnpm typecheck`. Los E2E y la comparación visual anteriores siguen siendo la
evidencia de componentes: esta corrección solo cambia pruebas y documentación.
