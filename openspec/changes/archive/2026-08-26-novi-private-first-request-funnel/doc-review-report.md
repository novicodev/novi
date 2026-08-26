# Documentation Review Report: novi-private-first-request-funnel

**Date**: 2026-08-23
**Reviewer**: sdd-doc-review (automated)
**Idioma del informe**: Español, solicitado para esta fase

## 1. Resumen ejecutivo

La documentación queda alineada con el posicionamiento **private-first**: Novi vende y produce invitaciones por encargo; la landing pública captura intención; el equipo trabaja internamente; solo una invitación publicada llega a `/{slug}`. El intake comercial se documenta como separado de `events`, con handoff manual y sin creación automática de drafts.

La seguridad completa del editor/admin queda explícitamente fuera del slice público y se registra como una dependencia P1 separada. Es un requisito duro antes de datos reales de clientes, operaciones de producción o cualquier afirmación de que el editor es realmente privado.

## 2. Acciones realizadas

### Documentación de arquitectura y producto

- **Archivo**: `openspec/specs/public-landing/spec.md`
  - **Acción**: Actualizado.
  - **Resumen**: La landing ahora se describe como entrada a un servicio por encargo; se añade el límite público contra editor, rutas admin y datos internos; el CTA apunta al intake público, no a `/admin/events`; WhatsApp queda como complemento.

- **Archivo**: `openspec/specs/event-management/spec.md`
  - **Acción**: Actualizado.
  - **Resumen**: `Event` queda definido como unidad de producción/publicación, separada de solicitudes comerciales. Se documenta la asociación nullable y manual con `service_requests`, sin creación automática de eventos.

- **Archivo**: `docs/adr/0004-private-first-intake-separated-from-events.md`
  - **Acción**: Creado como ADR-0004 Proposed.
  - **Resumen**: Registra la decisión de usar `service_requests` como fuente canónica del funnel, el límite de lectura pública, el handoff manual, la separación de `events` y la dependencia P1 de auth/RLS.

- **Archivo**: `docs/adr/0002-data-only-registry-compose-themevars.md`
  - **Acción**: Actualizado.
  - **Resumen**: Se añadió el enlace de Related al ADR-0004; no se alteró la decisión histórica sobre theming.

### README y documentación de dominio

- **Archivo**: `README.md`
  - **Acción**: Actualizado.
  - **Resumen**: Se actualizó el posicionamiento, el diagrama para incluir `service_requests`, el límite de seguridad, el flujo de intake, el routing/action planificado y el roadmap de seguridad. Se conserva el ciclo de invitaciones y la exposición exclusiva de `/{slug}` publicado.

- **Archivo**: `features/invitations/README.md`
  - **Acción**: Actualizado.
  - **Resumen**: Se separó explícitamente el dominio de intake del ciclo de invitaciones y se documentó que el editor/admin es interno pero no security-private hasta completar el P1 de autenticación, autorización y RLS restrictivo.

### ADR y archivos deliberadamente no modificados

- **`docs/adr/0001-jsonb-dual-rsc-zustand.md`**: sin cambios. Continúa describiendo correctamente el ciclo `draft`/`published`, el renderer compartido y Zustand; su afirmación histórica de admin confiable debe leerse junto con el nuevo ADR-0004.
- **`docs/adr/0003-scoped-token-injection-non-template-surfaces.md`**: sin cambios. El funnel no modifica tokens ni superficies de templates.
- **`openspec/README.md`**: sin cambios. No necesita conocer el comportamiento de una capability concreta.
- **Specs `invitation-editor`, `public-invitation`, `invitation-template`, `shared-primitives` y `template-editorial-calida`**: sin cambios. No se alteran editor, renderer, configuración de invitaciones, storage, templates ni publicación de invitaciones.
- **Artefactos archivados**: sin cambios; permanecen como historial inmutable.

## 3. Límite público vs. interno

| Superficie | Permitido en este slice | Prohibido / fuera de alcance |
|---|---|---|
| Landing `/` | Copy de servicio, expectativa, proceso y CTA al intake | Editor, `/admin/events`, drafts, requests internas o datos de clientes |
| Intake público | Insert mínimo validado, consentimiento, confirmación y WhatsApp opcional | Select público, detalle de requests, creación automática de `events` |
| Operación interna | Calificar request, tomar notas, crear/asociar event al iniciar producción | Presentar el admin como seguro sin auth/RLS efectivos |
| Invitación pública `/{slug}` | Solo `published_config` de eventos publicados | `draft_config`, brief comercial o datos de `service_requests` |

La política documentada para RLS/auth es, por tanto: la inserción pública debe ser estrecha y validada; las lecturas de solicitudes son internas y autenticadas; el editor/admin completo permanece bloqueado como uso real hasta el issue P1 separado.

## 4. Issue de seguridad separado y dependencia

La propuesta inicial trataba auth completa y rate limiting como hardening posterior. La aclaración del usuario fija una interpretación más estricta:

1. El funnel público puede definirse y prepararse sin exponer el editor.
2. La seguridad completa del editor/admin debe ser un **issue P1 separado**, fuera del slice inmediato.
3. Ese issue es una **dependencia dura** antes de guardar datos reales de clientes, operar producción real o llamar privado al editor.
4. El slice no debe “resolver” la dependencia mediante copy, rutas ocultas o contexto de uso; necesita autenticación, autorización y RLS verificables.

No se creó ni actualizó ningún issue de GitHub, conforme a la instrucción de esta fase.

## 5. Issues y PR afectados

| Referencia | Impacto documental / decisión |
|---|---|
| **#9** | Futuro P2 de completitud del registry/adapters. No bloquea intake ni requiere cambios documentales ahora. |
| **#10** | Riesgo directo: faltan integración y E2E para submit, action, aislamiento y handoff. Se mantiene como follow-up; los contratos unitarios y gates existentes siguen siendo la base inmediata. |
| **#11** | Evolución P1 del backoffice/schema-driven editor. No es prerequisito para vender ni producir con templates actuales; no se mezcla con intake. |
| **#12** | Refactor P2 de estructura interna. Sin impacto en el funnel; queda fuera para preservar rollback y presupuesto. |
| **#13** | Personalización avanzada P2. No-go para adquisición; se reconsidera después de validar qué personalización se vende. |
| **#14** | Visión P3 de operaciones AI. No se expone agente/API; la producción continúa humana y revisable. |
| **#15** | Higiene documental P2. Este review corrige las referencias necesarias para el nuevo posicionamiento, pero no hace una limpieza global no relacionada. |
| **#16** | PR de landing fusionado: se conserva su landing, tokens, guards y base editorial; solo se cambia el significado/target del CTA, sin convertir la landing en editor. |

## 6. Veredicto de impacto

- **Cambios necesarios**: `public-landing`, `event-management`, README raíz, README de invitaciones, ADR-0002 (cross-reference) y ADR-0004.
- **Cambio de capability nueva**: la especificación detallada de `service-request-intake` debe ser elaborada por `sdd-spec`; este review no inventa el contrato completo de campos, estados o action.
- **Sin cambios**: renderer, editor, templates, Storage de invitaciones, publicación pública y primitivas compartidas.
- **No implementado**: ningún `.ts`, `.tsx`, `.sql` ni issue de GitHub fue tocado.

## 7. Riesgos restantes

- **Alto — RLS/auth incompletos**: una tabla aislada no hace privado al editor existente. El issue P1 debe preceder datos reales y producción.
- **Alto — abuso del insert público**: honeypot/cooldown, límites, observabilidad y rate limiting deben quedar en specs/tasks; no confundir validación con protección completa.
- **Medio — intake y handoff manual**: hace falta una bandeja/procedimiento interno en el slice posterior, con asociación nullable y trazable.
- **Medio — cobertura**: `#10` sigue siendo riesgo de confianza; E2E debe cubrir landing → request → handoff cuando Playwright esté disponible.
- **Medio — presupuesto**: landing, migración, action, bandeja y tests pueden superar 400 líneas; mantener slices stacked-to-main y pedir decisión antes de apply.

## 8. Próximo paso recomendado

`sdd-spec`, con dos salvedades explícitas: (a) definir `service-request-intake` y el slice público sin exponer el editor; (b) registrar la seguridad completa del editor/admin como dependencia P1 separada y condición de salida hacia datos/operaciones reales.

## 9. Conteo

- Documentación de arquitectura/specs actualizada: **2**
- ADRs creados: **1**
- ADRs existentes con cross-reference: **1**
- READMEs actualizados: **2**
- Documentos revisados y sin cambios: **8+**, incluidos ADR-0001/0003, `openspec/README.md` y specs no afectadas
- Issues/PR modificados: **0**
