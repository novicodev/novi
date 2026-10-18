# Consolidación de producción mediante templates (#133 / #296)

Decisión del propietario: diseños React versionados con composición propia y
runtime común de producción. Evoluciona ADR-0030; no requiere motor universal.

Entrega acotada sobre #297, preservando su trabajo y gates visuales:
- templates/ para releases React exactas; imports actualizados, sin shims.
- compiler canónico común y compilador Shared local al template.
- Kit único de comportamiento; presentaciones exclusivas locales.
- retirar Elegante y componentes/alias/decoration view sin consumidores.
- aislar legacy necesario, conservar editor/onboarding/ruta/publicación/invitados.

La auditoría alojada detectó referencias persistidas: no se retira Basic/Editorial
ni se modifica DB automáticamente. No cambiar contratos publicados, migrations,
RLS, assets versionados, Astro o producción. #278 mantiene selección/settings y
piloto; no abrir otro epic. Ver ADR-0031, docs/invitation-architecture.md y el
inventario concreto de limpieza de DB.

Validación: resolver exacto/negative releases, entradas legacy heredadas,
compilación y render simultáneo A/B sin cruce/mutación, snapshots y fingerprints,
CSS independiente, previews y publicación. Baseline completa y regresiones locales
integration/E2E de Rosa, Shared y legacy, con credenciales exclusivas 127.0.0.1.
