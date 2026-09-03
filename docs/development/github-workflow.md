# Flujo de desarrollo en GitHub

Este documento define la coordinación del trabajo técnico de Novi. No sustituye las decisiones de producto o arquitectura de OpenSpec y los ADRs.

## Contrato entre artefactos

- **OpenSpec y ADRs** explican el comportamiento y las decisiones ya acordadas.
- **GitHub Issues** dicen qué unidad concreta de trabajo debe realizarse.
- **`AGENTS.md`** explica cómo trabajar permanentemente en el repositorio.
- **Pull requests** registran cómo se implementó el Issue, su validación y sus riesgos.

El implementador ejecuta el contrato; no redefine unilateralmente el producto ni la arquitectura.

## Un solo Project de desarrollo

Usar un único GitHub Project, **Novi Development**, con un campo `Status` y estas columnas:

1. `Backlog`: trabajo identificado pero aún no preparado.
2. `Ready`: trabajo priorizado y ejecutable. Un Issue para agentes requiere además `agent-ready`.
3. `In Progress`: existe una persona/agente responsable y una branch aislada.
4. `Review`: existe un PR listo para revisión.
5. `Blocked`: falta una decisión, dependencia o condición externa; el bloqueo debe quedar escrito.
6. `Done`: PR fusionado o Issue cerrado con una explicación verificable.

No crear Projects por producto o iniciativa. Usar Milestones para objetivos grandes, inicialmente cuando exista trabajo aprobado: `Novi MCP v1`, `Admin v1`, `Invitation Management v1` y `Client Onboarding v1`.

## Labels mantenibles

Cada Issue debería tener un tipo y un área. Los estados para agentes son excepciones explícitas, no una segunda copia de las columnas del Project.

| Grupo | Labels | Uso |
| --- | --- | --- |
| Tipo | `type:feature`, `type:bug`, `type:refactor`, `type:docs`, `type:security`, `type:chore` | Naturaleza principal del cambio; conserva la convención prefijada que ya usa Novi. |
| Área | `area:admin`, `area:mcp`, `area:projects`, `area:invitations`, `area:guests`, `area:onboarding`, `area:infra` | Dominio principal afectado. |
| Preparación | `agent-ready`, `needs-human`, `needs-spec` | Aptitud y bloqueo del trabajo asistido. |

`agent-ready` significa que un agente puede implementar el Issue sin tomar decisiones importantes de producto o arquitectura. No significa “priorizado” ni autoriza merge automático, acceso a producción, operaciones destructivas o ampliaciones de alcance. `needs-spec` indica que faltan decisiones que deben vivir en OpenSpec/ADR. `needs-human` indica que se necesita una decisión, credencial, revisión sensible o acción externa humana. Quitar `agent-ready` cuando aparezca cualquiera de esos bloqueos.

Antes de aplicar `agent-ready`, verificar:

- [ ] Objetivo inequívoco y contexto suficiente.
- [ ] Alcance definido.
- [ ] Fuera de alcance definido.
- [ ] Criterios de aceptación verificables.
- [ ] Dependencias resueltas o declaradas.
- [ ] Decisiones de producto relevantes ya tomadas.
- [ ] Decisiones arquitectónicas relevantes ya tomadas y enlazadas.
- [ ] Estrategia de validación conocida y compatible con el repositorio.

## Flujo de un Issue

1. Convertir la necesidad en una spec/ADR si requiere decisiones nuevas.
2. Crear un Issue pequeño desde el template, enlazar sus fuentes y asignarlo al Milestone apropiado.
3. Revisar el contrato; aplicar `agent-ready` y mover a `Ready` solo cuando corresponda.
4. Una persona o agente toma un Issue principal, lo mueve a `In Progress` y crea una branch aislada.
5. Implementar solo el alcance acordado y validar según la superficie afectada.
6. Abrir un PR con `Closes #<issue>` y mover a `Review`.
7. CI ejecuta lint, typecheck, tests unitarios y build. El autor documenta integración/E2E cuando apliquen.
8. Un humano revisa decisiones, riesgo, seguridad y resultado. Sin merge automático.
9. Tras aprobación y CI verde, hacer squash merge o merge según la historia que se quiera conservar; cerrar el Issue y moverlo a `Done`.

Branches humanas: `feat/<nombre>`, `fix/<nombre>`, `refactor/<nombre>` o `docs/<nombre>`, siguiendo la historia actual. Branches creadas por automatización futura: `codex/<issue-number>-<nombre>`. Los commits mantienen asuntos Conventional Commit. No se trabaja directamente sobre `main`.

## Validación y CI

El gate reproducible de cada PR ejecuta, en un solo job y sin secrets:

```text
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

`pnpm test:integration` y `pnpm test:e2e` existen, pero no forman parte del CI base: requieren un stack Supabase local, `.env.test.local`, seed administrativo y, para E2E, un servidor/build de prueba. Quien cambie RLS, RPC, Storage o journeys críticos debe ejecutarlos localmente y registrar el resultado en el PR. Automatizarlos en CI debe ser un Issue independiente que diseñe servicios efímeros y credenciales de prueba; nunca debe apuntar a Supabase alojado.

No existe formatter ni cobertura configurados. No deben presentarse como gates hasta que un Issue separado los introduzca deliberadamente.

## Seguridad para trabajo asistido

Toda ejecución futura de un agente debe:

- tomar un solo Issue principal `agent-ready`;
- usar una branch aislada y abrir PR para revisión humana;
- respetar fuera de alcance y detenerse ante decisiones faltantes o contradictorias;
- no añadir dependencias, tocar componentes adyacentes ni cambiar arquitectura sin autorización;
- no hacer push a `main`, aprobar/fusionar su propio PR ni habilitar auto-merge;
- no ejecutar operaciones destructivas, migraciones de producción ni comandos contra credenciales alojadas;
- reportar decisiones menores, validaciones, riesgos y bloqueos en el PR;
- respetar CI y solicitar intervención humana ante fallos no resolubles dentro del alcance.

## Ruleset recomendado para `main`

Configurar manualmente en GitHub, porque las reglas del repositorio no se declaran de forma fiable desde archivos versionados:

- requerir pull request antes de mergear y al menos **1 aprobación**;
- descartar aprobaciones cuando aparezcan commits nuevos;
- requerir resolución de todas las conversaciones;
- requerir el check `Lint, types, unit tests, and build`;
- requerir branch actualizada antes del merge cuando el ritmo del equipo lo permita;
- bloquear force pushes y eliminación de `main`;
- impedir bypass salvo administradores designados para emergencias auditables;
- no permitir pushes directos ni auto-merge;
- opcionalmente exigir historial lineal si se adopta squash merge como convención única.

Configurar además en el repositorio: permitir squash merge, borrar branches fusionadas y mantener Actions con permisos de solo lectura por defecto. CODEOWNERS puede añadirse cuando existan responsables estables; inventarlos ahora produciría una protección falsa.

Estado actual: GitHub no permite rulesets ni protección clásica de branches para este repositorio privado con el plan de la cuenta vigente. Para activar este gate, se debe actualizar el plan de GitHub o hacer público el repositorio; después se aplican las reglas anteriores a `main`. Mientras tanto, la revisión y el no hacer push directo son una convención operativa, no una barrera técnica.

## Evolución futura, sin automatización actual

La estructura admite posteriormente este circuito: `Issue agent-ready → agente asignado → branch → implementación → validación → PR → CI → reviewer humano → aprobación → merge`. La automatización deberá verificar de nuevo el contrato del Issue antes de empezar, cambiar el estado del Project y devolver el trabajo a `Blocked`/`needs-human` cuando surja una decisión no delegada.

GitHub puede conservar el estado del trabajo técnico mientras un futuro Novi MCP conserva el estado operacional del negocio. La relación debería ser mediante identificadores y enlaces explícitos, sin duplicar en GitHub datos privados ni convertir Issues en la fuente de verdad del negocio. No se define todavía protocolo, sincronización ni permisos: esas decisiones pertenecen a la futura spec de `Novi MCP v1`.

## Primer caso: Novi MCP v1

No hay actualmente una spec de Novi MCP en `openspec/`, `docs/adr/` ni `features/`. Por tanto, el milestone puede reservar el objetivo, pero todavía no deben crearse Issues de implementación ni aplicarles `agent-ready`.

El primer trabajo correcto es una spec que defina al menos: usuarios y casos de uso; límites entre estado operacional de Novi y trabajo técnico de GitHub; recursos/herramientas MCP; autenticación y autorización; clasificación de datos; idempotencia, auditoría y errores; operaciones explícitamente prohibidas; y estrategia de pruebas. Solo después se divide en Issues verticales pequeños según los contratos decididos, evitando asumir de antemano transporte, SDK, esquema o permisos.
