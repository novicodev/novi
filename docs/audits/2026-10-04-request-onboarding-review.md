# Solicitud pública y onboarding privado

## Alcance

Revisión realizada el 4 de octubre sobre `origin/main` e81a662. Mejora implementada únicamente en `/request`; referencia funcional: #235, ADR 0024 y `openspec/specs/base-addons-activation/spec.md`.

## Solicitud pública

- Campos con borde visible, altura mínima de 44 px y texto editable de 16 px.
- Grupos «Tu contacto» y «Sobre tu evento».
- Selector visible WhatsApp/email; etiqueta, ejemplo, teclado y autocompletado según el canal.
- Fecha localizada conservando ISO; fecha y comentarios marcados como opcionales.
- Validación antes del envío con el esquema existente `ServiceRequestSchema`; errores junto al campo y foco en el primer error.
- Consentimiento con área táctil amplia y explicación breve del siguiente paso.
- Conserva diseño, variante, addons, tipo de evento editable, honeypot, idempotencia y acción pública.

## Onboarding privado: revisión sin cambios

El recorrido nuevo usa `ProductionOnboardingForm`: Datos → Celebración → Contenido → Fotos → Revisión. Parte del diseño elegido y no exige brief creativo. El recorrido histórico con brief permanece en `ClientOnboardingForm`.

| Pantalla | Hallazgo | Recomendación |
| --- | --- | --- |
| Datos | Nombre y fecha claros; controles móviles de 44 px. | Conservar su sencillez. |
| Celebración | Ceremonia condicional y recepción separadas; sin desbordamiento en el caso revisado. | Verificar ceremonia afirmativa en recorrido integrado. |
| Contenido | Inputs y textarea de 11 px; algunos inputs de 42 px. Pantalla extensa. | Texto editable de 16 px en móvil, controles de 44 px y agrupación por propósito. |
| Fotos | A 390 px, el input oculto `#production-photo` mide 396 px y termina en x=432, provocando desbordamiento. | Corregir dimensiones y posición del control oculto; comprobar selección y teclado. |
| Revisión | Acciones «Editar», fecha localizada y pendientes visibles. | Enlazar errores a su sección. |

Las recomendaciones privadas no se implementan en este PR.

## Límites de la evidencia privada

Las cinco pantallas se renderizaron a 390/1440 con el componente real y datos ficticios mediante una ruta temporal eliminada al terminar. Se inspeccionaron capturas y se midieron controles y desbordamiento. Esta evidencia visual no verifica acceso, guardado, subida ni finalización protegidos.

El 4 de octubre, `pnpm exec playwright test e2e/base-addons-request.spec.ts e2e/production-onboarding.spec.ts` pasó los dos casos públicos. Los dos casos privados fallaron preparando el fixture antes de navegar: `confirm_base_invitation_request` no estaba disponible con la firma invocada en el stack local `127.0.0.1:55321`. No se aplicaron migraciones para resolverlo.

Los resultados actualizados de lint, typecheck, unitarias, build y navegador público se detallan en el PR. Producción y Safari/iOS real no verificados.
