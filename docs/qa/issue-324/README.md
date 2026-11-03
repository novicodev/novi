# Evidencia de auditoría #324

Base y conclusiones: [informe](../../audits/issue-324-invitation-kit.md).
Datos sintéticos; sin DB, acceso alojado ni escrituras de RSVP.

## Reproducir los hallazgos

```sh
pnpm install --frozen-lockfile
pnpm exec vitest run --config docs/qa/issue-324/vitest.config.mts
```

Las dos pruebas de `reproduce.test.tsx` confirman el defecto hosts-only y la
brecha semántica del schema en la base auditada. Son diagnósticas: una reparación
correcta hará que dejen de pasar y deberá sustituirlas por aceptación en `src/`.
El config es separado para no añadir esas expectativas a `pnpm test`.

## Render de producción local

En una terminal, sin cargar `.env.local`:

```sh
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55321 NEXT_PUBLIC_SUPABASE_ANON_KEY=synthetic-audit-no-session pnpm build
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55321 NEXT_PUBLIC_SUPABASE_ANON_KEY=synthetic-audit-no-session pnpm exec next start -p 3324
```

En otra terminal:

```sh
node docs/qa/issue-324/browser.mjs /tmp/novi-324-luz-qa
```

La clave es texto sintético; solo satisface la construcción del cliente de Auth
del proxy. No hay sesión, token de invitado ni consulta de datos de proyecto.
La ruta de demo compila fixtures y renderiza el componente real. El script usa
Chromium con `--disable-dev-shm-usage` por un crash inicial del navegador.

- [Resultados](browser-results.json): cuatro anchos, carga, overflow, recursos,
  foco inicial y activación de la continuación con Enter; Maps se inspecciona sin
  navegar. Rechazar consentimiento intenta persistir mediante `/api/privacy` local:
  devuelve 503 al no haber backend configurado; se registra en `failed`, sin
  afectar navegación ni producir errores JavaScript. No prueba persistencia.
- [Móvil 390](luz-390.png) y [escritorio 1440](luz-1440.png): primera visita,
  consentimiento visible; fuentes y ambas imágenes esperadas decodificadas.
- [Fallo de imágenes](luz-failed-images-390.png): nombre/superficie disponibles,
  sin overflow; permanecen indicadores nativos de imagen rota.
- Sin JS: hechos e itinerario presentes; countdown permanece en guiones.

No son benchmarks ni E2E de publicación. No se midieron exhaustivamente contraste,
lector de pantalla, touch o todas las variantes de catálogo.

## Harness Kit existente

```sh
node scripts/qa/kit-variants.mjs /tmp/novi-324-kit-qa
```

La ejecución original falla con `process is not defined` en `next/navigation`.
Una copia temporal con defines de entorno y un `window.process.env` sintético
produjo 22 capturas, pero terminó en timeout y no generó `measurements.json`.
[Log del intento adaptado](kit-attempt.log). Se revisó visualmente Rosa con foto
a 390 px; esa observación es parcial. La copia temporal fue eliminada y no se
alteró el harness productivo. No reportar las 40 comprobaciones como aprobadas.
