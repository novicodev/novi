# #341 — Catálogo por celebración

Base: `origin/main` `004b6b5`. Rama: `codex/341-catalog-event-filters`.

## Contrato implementado

`PortfolioFamily.catalogEventTypes` clasifica descubrimiento editorial, independientemente de la etiqueta libre `eventType`, `requestEventTypes`, `requestEnabled` y los contratos de producción. Todas las familias tienen categorías explícitas; TypeScript limita los valores a `PortfolioEventType` y las pruebas de metadatos rechazan IDs sin categoría visible definida, listas vacías y duplicados.

| Familia | Categorías | Visibilidad actual |
| --- | --- | --- |
| Jardín verde | XV, boda | Disponible |
| Vino moderno | XV | Disponible |
| Azul lavanda | XV | Disponible |
| Neutro moderno | XV, cumpleaños | Fuera del listado público |
| Rosa floral | XV | Disponible |
| XV romántico | XV | Fuera del listado público |
| Azul y dorado | XV | Fuera del listado público |
| Cielo floral | XV | Disponible |
| Luz de Gracia | Primera Comunión | Demo en preparación, sin solicitudes |

Los controles conservan el orden Todos → XV años → Boda → Cumpleaños → Primera Comunión, omitiendo categorías sin familias públicas. Por eso Cumpleaños tiene metadatos pero todavía no muestra un control. Una URL directa `?evento=cumpleanos` muestra un estado vacío y permite volver a Todos.

`?evento=xv`, `boda` y `first-communion` filtran las dos colecciones públicas sin cambiar su orden ni duplicar familias. Valores vacíos, desconocidos o repetidos resuelven a Todos. Los enlaces del servidor funcionan sin JavaScript y permiten refresh, atrás y adelante; el filtro activo usa `aria-current`, el resultado tiene `role=status` y los controles admiten teclado y foco visible. El catálogo usa `searchParams` asíncrono y pasa a renderizarse por petición; no añade un componente cliente ni consulta datos persistidos.

El enlace «Elegir diseño» transmite `eventType` cuando está admitido por `requestEventTypes`; conserva el default histórico únicamente para familias de un solo tipo. El configurador y la solicitud existentes conservan esa intención, addons y variantes históricas. La clasificación no habilita Luz ni otorga autorización comercial/productiva. La validación servidor completa sigue pendiente de #338 y no se declara resuelta aquí.

## Validación local

- RED: `pnpm test src/lib/portfolio/catalogFilters.test.ts` falla antes de crear el módulo.
- `pnpm lint`: pasa, 0 errores y 13 advertencias en archivos ajenos al cambio.
- `pnpm typecheck`: pasa.
- `pnpm test --maxWorkers=2`: 203 archivos, 1.643 pruebas pasan.
- `pnpm test:e2e e2e/catalog-filters.spec.ts`: 8/8 pasan en Chromium contra `pnpm build && pnpm start` del harness de producción local, puerto 3100. El build pasa.
- El recorrido verifica historial/refresh, parámetros manipulados, estado vacío, Luz sin CTA comercial, XV/boda hasta el formulario real, reconfiguración, alias `design`, variante `atardecer`, navegación sin JavaScript, teclado/foco y ausencia de overflow en 320/390/768/1440 px.
- Capturas en `docs/screenshots/issue-341/`: listado completo en los cuatro tamaños y estados boda/Primera Comunión en 390/1440. Se rechaza el consentimiento opcional de anuncios antes de capturar para ver el catálogo sin el banner superpuesto.
- `git diff --check`: pasa.

Las pruebas usan exclusivamente `.env.test.local`, `127.0.0.1:55321` y la comprobación de identidad del harness sobre el stack local preexistente. Son anónimas y no envían solicitudes ni escriben filas; no se modifican migraciones, RLS, RPC, Storage, usuarios ni credenciales. No se ejecuta integración de base de datos porque no cambia esa superficie.

La revisión visual cubre las capturas de Chromium local. Roles, nombres y foco tienen comprobaciones automatizadas; no se hizo una sesión manual con lector de pantalla ni se verificó Safari/iOS físico. Sin CI, preview remoto ni producción verificados en esta sesión.

## Limpieza

El harness detiene su servidor de puerto 3100 al terminar. No se iniciaron stacks ni contenedores. Se conservan los contenedores que estaban activos antes de la sesión, incluido Supabase `novi` y los servicios ajenos. El checkout principal conserva sus cambios locales intactos.

## Reversión

La unidad de entrega incluye metadatos, filtros, página, regresiones y capturas. Revertir su commit restaura el listado anterior y sus enlaces sin tocar solicitudes existentes, contratos comerciales, base de datos ni producción.
