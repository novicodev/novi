# Issue #304 — Organizer

El portal conserva su sesión, RLS, slugs y tokens, y añade resumen de invitados/cupos/respuestas, búsqueda y filtros combinados, lista de lectura y formulario común de alta/edición. El formulario usa los esquemas existentes y conserva el borrador ante fallos. Los nuevos invitados conservan un token por borrador para recuperar una inserción ya confirmada cuando se pierde la respuesta. Las operaciones comprueban la fila devuelta y siempre liberan el estado pendiente.

El correo se retira del formulario, la lista y la búsqueda; los correos guardados se conservan al editar. Los estados combinan texto e icono con verde (confirmado), ámbar (pendiente) y rojo (no asistirá).

El teléfono se guarda con indicativo explícito mediante selector de país o número pegado con `+`/`00`. Los números heredados ambiguos se mantienen al editar otros campos y requieren revisar el indicativo antes de abrir WhatsApp. No se comprueba si un número tiene una cuenta de WhatsApp.

«Enviar invitación» abre un chat con el enlace personalizado del invitado; «Abrir WhatsApp» abre el chat sin mensaje. El organizador confirma el envío. No se envían mensajes automáticamente, no se registra entrega y no se modifica RSVP al pulsar esos enlaces. Contrato: [WhatsApp Click to Chat](https://faq.whatsapp.com/5913398998672934).

El nombre visible del evento se obtiene en el servidor después de validar la cuenta activa de la sesión. En eventos independientes sin nombre se muestra «Tus invitados». Los usuarios existentes se conservan; #303 ya gestiona slugs naturales para proyectos nuevos. El seguimiento #301 sobre activación permanece separado.

No hay migraciones, dependencias nuevas ni cambios de permisos. Los componentes shadcn añadidos utilizan las dependencias ya instaladas y el helper `cn` local. No hay modificaciones ni pruebas con datos de producción.

## Verificación


Stack de pruebas: API `127.0.0.1:55303` (`/tmp/novi-302-stack`), sin cambios de esquema ni uso de credenciales de producción.

- `pnpm typecheck`.
- `pnpm lint`: 0 errores, 13 advertencias heredadas fuera del cambio.
- `pnpm test`: 181 archivos / 1461 pruebas.
- `pnpm test:integration tests/integration/organizer-metadata.test.ts tests/integration/organizer-accounts-rls.test.ts`: 7 pruebas sobre identidad de sesión, acceso revocado y aislamiento de invitados.
- `pnpm test:e2e e2e/organizer-experience.spec.ts --retries=0 --max-failures=1`: 7 recorridos contra build de producción local. Flujo completo a 320/390/768/1440 px, enlaces y portapapeles, validación y foco, tratamiento y respuesta, borrador conservado al cancelar eliminación, eliminación confirmada y cierre de sesión comprobado tras recarga. Casos adicionales de inserción confirmada con respuesta perdida, error de carga distinto de lista vacía, actualización sin filas, fallos de portapapeles/salida y nombre de 120 caracteres con movimiento reducido.
- Los enlaces WhatsApp se inspeccionan sin abrirlos ni enviar mensajes a terceros.
- `git diff --check`.

## Capturas con datos sintéticos

![Lista móvil](list-390.png)

![Lista escritorio](list-1440.png)

![Formulario móvil](form-390.png)

## Entrega

No requiere migración ni variables nuevas. El PR debe integrarse y desplegarse para activar la nueva interfaz de producción. Los nombres/usuarios existentes no se renombran. La funcionalidad anterior puede restaurarse revirtiendo el commit de aplicación, sin cambios de datos.
