# ADR 0033: Variantes de composición cerradas en el Kit

- Estado: aceptado por el propietario en el plan de #307
- Fecha: 2026-10-22
- Relación: ADR-0031, #181 y #307

El Kit comparte JSX cuando existe equivalencia estructural. Un Hero centrado o
con retrato dividido es una composición; floral o ceremonial son identidades
visuales que no deben convertirse en identificadores de variantes.

`Hero` comparte sección, título, texto, fecha, continuación y retrato. Los templates
conservan clases CSS Modules, fuentes, paleta, artwork, halo, recortes, responsive
y animación. El mapa tipado de clases y el punto de decoración son APIs de código,
no campos configurables desde clientes o snapshots. No se crea un Hero universal.

Los manifests declaran soporte y receta serializable. Las variantes se registran
en el Kit y se resuelven sin sustituciones de solicitudes explícitas. La variante
split exige un retrato. La condición histórica de Rosa selecciona split con
retrato resuelto y centered sin él; XV usa centered con retrato posterior.

Las recetas históricas de cada `v1/presentation.ts` son estables e independientes
de futuros defaults de manifests. La proyección añade la selección únicamente a
props en memoria. No cambia compiler, JSON persistido, settings ni fingerprints.
Un cambio incompatible de defaults/composición exige otra versión; registrar una
variante nueva no cambia el comportamiento de documentos existentes.

Countdown comparte su JSX entre Rosa y XV, con classic histórico y editorial
opcional. Shared y legacy no se migran. Existencia de una vista no implica
capability, entitlement o autorización comercial. El consumidor conserva sus
gates; no se añaden servicios, configuración operativa ni persistencia.

Guía de extensión y límites: [variantes del Kit](../kit-variants.md).
