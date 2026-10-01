# Solicitud e intake de producción continuo — #269

## Recorrido

Diseño → contacto + plan/addons solicitados → Datos → Celebración → Contenido →
Fotos → Revisión → Enviar solicitud. El admin revisa, califica y confirma alcance y
precio. El cliente conserva su mismo enlace y las respuestas/archivos guardados.

Los addons se configuran **después de la contratación**, según la aclaración del
propietario. En el público, solicitarlos registra sólo intención. Por ejemplo:
solicitar música y galería y confirmar únicamente música produce un grant de música;
el privado pide canción y mantiene oculta la galería.

## Contratos y owners

| Información | Antes de confirmar | Después de confirmar |
| --- | --- | --- |
| Contacto y referencia | `service_requests` | Registro comercial histórico y customer |
| Diseño estable | `service_requests.catalog_design_id` | `projects.catalog_design_id`, inmutable |
| Plan y addons solicitados | `requested_package_id`, `requested_addons` | Intención histórica; no concede permisos |
| Respuestas de producción | `request_intakes.form_answers` | `events.form_answers`, staging vacío |
| Uploads | `request_intake_assets`, bucket privado existente | `project_assets`, mismos IDs y paths |
| Entitlements efectivos | Ninguno derivado de esta solicitud | Paquete confirmado + grants explícitos |
| Precio acordado | Sin pedido ni total | `orders.total`, valor explícito o NULL |

Allowlist comercial en `src/lib/commercial/addons.ts`:

| ID estable | Producto | Grants tras confirmación |
| --- | --- | --- |
| `music` | Música | music |
| `photo-gallery` | Galería de fotos | gallery |
| `animated-envelope` | Sobre animado | envelopeMotion |
| `novi-rsvp` | RSVP Novi / gestión de invitados | noviRsvp + guestManagement |

No se derivan productos del catálogo interno. `giftRegistry`, WhatsApp ni decisiones
visuales se ofrecen como addons. Los grants adicionales explícitos siguen admitidos;
los grants marcados `addon` deben pertenecer al catálogo aprobado.

La selección se valida en servidor: IDs, disponibilidad del paquete, capabilities
válidas, dependencias/incompatibilidades y revisión optimista. La selección editable
del borrador no borra respuestas guardadas ni modifica accesos efectivos.

## Seguridad, cuotas y retención

- Contacto, honeypot y límite distribuido existente: 3 solicitudes por contacto/10 min.
- Emisión pública: 20 intentos por IP/día y 500 globales/día; el proxy debe proporcionar
  `x-vercel-forwarded-for` o `x-forwarded-for` fiable. Sin header se usa un bucket común.
- Acceso/checkpoints: 30 operaciones por token/minuto, distribuido y fail-closed.
- Upload público: una foto principal, 10 MB, JPEG/PNG/WebP/GIF; valida tamaño,
  MIME/metadatos, firma inicial, descripción y consentimiento. Reserva SQL
  antes de subir; incluye pendientes en cuota. Presupuesto global: 100 intentos/día
  (máximo 1 GB/día). No permite audio ni galería por simple solicitud comercial.
- Paths reservados por UUID futuro de proyecto. RLS y permisos privados impiden leer
  datos/blobs con anon o usuario normal. URLs firmadas de admin duran cinco minutos.
- Borradores: 30 días; enviados: 90 días. Caducidad y revocación bloquean guardado,
  envío, upload y confirmación. Promoción no conserva un segundo owner activo.
- Limpieza no procesa uploads pendientes recientes (una hora de margen). Revoca
  primero y elimina objetos con Storage API; nunca escribe directamente `storage.objects`.
- Los enlaces privados existentes conservan su contrato. Rotación/revocación privada
  continúan con las acciones existentes; el enlace público deja de servir datos del
  borrador al promoverse y redirige al mismo `/start`; rotar el privado invalida también el token antiguo del
  enlace público, sin revelar el nuevo.

## Despliegue y rollback

Migración append-only: `20261001040336_unified_request_intake.sql`. Schema probado
exclusivamente en el stack local `127.0.0.1:553xx`; no aplicado en producción.
Requiere revisión humana. Aplicar la migración revisada antes de desplegar código.

No hay nuevas dependencias ni nuevas variables de la app. La operación necesita
programar diariamente el worker `node scripts/cleanup-request-intakes.ts` en un
scheduler de servidor, con credenciales server-only del entorno correcto y alertas
ante salida no cero. No está programado ni ejecutado en producción por este PR.
Usa `SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_URL` y `SUPABASE_SECRET_KEY` o la key legacy.
El worker emite únicamente cantidad procesada, no contacto, token ni paths.

Rollback operativo: desactivar emisión pública y worker, revertir código, exportar
borradores/intent/assets si se van a retirar tablas/columnas. Revocar nuevos accesos,
retirar los nuevos RPCs/trigger de protección y luego staging/columnas nuevas sólo
tras preservar datos. No retirar ni mover blobs o proyectos ya promovidos. No hay
rollback automático destructivo; los enlaces y owners canónicos previos permanecen.

## Verificación

Evidencia y cifras finales se registran en el PR. Capturas de datos ficticios en
`docs/screenshots/unified-intake/`. Ninguna credencial alojada se usa en pruebas.

La suite completa de integración presenta seis fallos de contratos/fixtures previos
reproducidos en un worktree limpio de `origin/main` sobre el mismo stack local:
precio legacy (`client-onboarding-rpc`), nombre de actividad y permisos RPC
(`create-project-with-brief-rpc`, dos tests), seed comercial (`event-onboarding`),
singleton de asset fixture (`project-assets-classification`) y disponibilidad de
plantilla (`rpc-create-project-draft`). No se modifican ni relajan esos tests.
Las ejecuciones completas también presentaron uno/dos fallos intermitentes de
ordenación en `mutate-project-task-rpc`: `activityFor` hace SELECT sin ORDER BY y
el test asume que `activity[1]` es el último evento. Se reprodujo también en
main (11 OK / 1 falla en una ejecución aislada, y 12 OK en otra); no se cambió el RPC, sus tablas ni su fixture para este issue. La suite
global no se considera verde; el PR conserva esta limitación explícita.

Relacionado con #235: reutiliza la intención de plan y la selección administrativa,
sin crear otro modelo comercial. Este PR no cierra #235 automáticamente.
