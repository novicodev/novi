# #313 — Primera Comunión

## Implementación

Definición por tipo sobre el registry y wizard privados existentes. Captura nombre, padres/padrinos/mensaje opcionales y uno o dos momentos con fechas y ubicaciones independientes. La pantalla de revisión respeta los campos visibles y permite volver a editar. No se solicita foto, música o galería.

La receta fijada `luz-de-gracia@1` pasa por el mismo selector, compiler, preview, aprobación y publicación del runtime. La proyección de answers se valida antes de generar. El compiler conserva fingerprints de hechos, settings, permisos y ausencia de assets. WhatsApp se resuelve con el normalizador y permisos existentes; RSVP Novi conserva el resolver existente.

El panel confirma Arco eucarístico sin ofrecer fotografía ni presets libres. El servidor rechaza archivos de cliente para Luz, y el contrato de settings limita heroAssetId=null y heroFocalPoint=center. No se habilitaron ventas: requestEnabled=false.

## Entorno

Stack independiente `novi-313-verification`, API 127.0.0.1:55361, DB 127.0.0.1:55362. Migraciones completas aplicadas al crear el stack; ninguna migración de producción. `.env.test.local` generado exclusivamente desde ese stack y administrador sintético sembrado con `pnpm seed:admin`.

Las suites con SQL usan `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi313-local` para comprobar que CLI y API corresponden al mismo stack.

## Evidencia

Resultados finales y capturas se registran después de ejecutar las suites. La primera ejecución E2E detectó un selector ambiguo del checkbox de confirmación en el test; se sustituyó por el selector accesible por rol. El piloto de XV romántico pasó en el reintento tras una espera de publicación (flaky); no se cambió su implementación.

## Resultado final local

- `pnpm lint`: 0 errores, 13 advertencias preexistentes.
- `pnpm typecheck`: correcto.
- `pnpm test`: 199 archivos, 1.563 tests correctos.
- `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi313-local pnpm test:integration`: 38 archivos, 218 tests correctos en la última ejecución. Una ejecución intermedia recibió una respuesta upstream inválida en project-assets-classification; la repetición completa pasó sin cambios de implementación.
- `pnpm test:e2e e2e/first-communion.spec.ts`: 3 correctos. Incluye reconstrucción de producción (`pnpm build`), captura reanudable, edición de secciones durante captura, revisión, confirmación de receta, preview del runtime, aprobación, publicación y lectura pública para cada modo. Comprueba identidad, cantidad de momentos y teléfono WhatsApp normalizado publicado.
- Regresiones ejecutadas en `e2e/production-onboarding.spec.ts` y `e2e/production-settings.spec.ts`: cinco journeys completados; XV romántico tuvo un reintento por espera de publicación. No se cambió ese test ni se ocultó el primer fallo.
- Capturas inspeccionadas a 390 y 1440 px: revisión legible, momentos condicionales correctos, sin desbordamiento horizontal. Entrada de nombre con foco/teclado comprobada en E2E; no constituye auditoría exhaustiva con lector de pantalla.
- SQL local confirma SECURITY INVOKER para guard, presets y RPC de settings.

![Revisión móvil](review-mobile.png)

![Revisión escritorio](review-desktop.png)

Producción y habilitación de ventas permanecen fuera de esta validación. Ambas migraciones requieren revisión antes de aplicarse a un entorno alojado.
