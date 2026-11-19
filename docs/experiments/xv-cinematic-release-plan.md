# Novi Cinematic: de estudio visual a release XV

Plan de evolución solicitado el 19-11-2026. La primera unidad, [#354](https://github.com/novicodev/novi/issues/354), extiende la skill y documenta este recorrido; no implementa aún la invitación completa. El prototipo [PR #353](https://github.com/novicodev/novi/pull/353), asociado a [#352](https://github.com/novicodev/novi/issues/352), permanece separado y sin merge. Sus checks CI/Vercel están aprobados al inspeccionarlos; la ruta `/dev/xv-cinematic` continúa siendo solo de desarrollo.

## Dirección propuesta: Un capítulo que florece

**Facts:** ocasión XV y alcance funcional solicitados. No hay cliente ni datos de evento confirmados. Alma y la flor de #353 son demostración; no se presentan como identidad o fotografía de una quinceañera real. Nombre, fecha, zona horaria del evento, lugares/mapas, textos, canal RSVP y fotografía autorizada quedan por confirmar para una entrega real.

**Preferences:** impacto editorial romántico, fotografía protagonista, profundidad y ambiente discretos, interactividad bajo control del visitante y continuidad hasta el cierre.

**Design plan:** conservar vino/marfil, tipografía de escala amplia y el motivo que se abre. La expectativa del inicio desemboca en una invitación íntima, crece en la fecha y termina en un gesto claro de asistencia. El nombre y las fotografías son el foco; detalles y RSVP descansan para poder leer y actuar.

La fotografía de una futura entrega tendrá retratos y una secuencia breve elegida por su relación visual, no por rellenar una grilla. La flor de muestra puede permanecer como material ambiental; no sustituye un retrato real. Los recursos de revisión serán licenciados o sintéticos identificados y no implicarán una biografía. Sin retrato autorizado, habrá una composición tipográfica completa, sin fotografía rota ni retrato inventado de la protagonista.

Romana editorial para nombre/fecha; itálica como segunda voz; tipografía de lectura para información. Evitar partículas aleatorias, efectos simultáneos, scroll horizontal obligatorio, zoom continuo y un fade-in idéntico en cada sección.

| Momento | Composición y movimiento distintivo | Lectura / adaptación móvil |
| --- | --- | --- |
| Apertura → presentación | El retrato contenido abre el nombre; la misma imagen cambia de encuadre y deja sitio al mensaje | Reencuadre encima del texto; control estático y enlace para continuar |
| Presentación → fecha | La fotografía cede su espacio a una fecha de gran escala, enlazada por el mismo margen editorial | Fecha completa siempre disponible; countdown subordinado, sin anuncios cada segundo |
| Ceremonia → recepción | Una línea acompaña el recorrido entre dos momentos; cambia el acento y el encuadre, no la accesibilidad del contenido | Secuencia vertical semántica, horas y mapas legibles; ceremonia solo si existe |
| Detalles | Reposo visual sobre papel cálido; luz ambiental muy tenue, detenible | Vestuario, regalos u otras notas solo desde contenido validado; sin movimiento de bloques de lectura |
| Galería | Secuencia fotográfica asimétrica que retoma el recorte inicial; gesto de ampliar una fotografía | Desplazamiento vertical, enlaces de imagen sin JS y diálogo con teclado/foco; sin arrastre obligatorio |
| RSVP y cierre | La composición se concentra en el nombre del invitado y la respuesta; el motivo de apertura reaparece en reposo | Identidad/cupos/estado y acciones estables; sin parallax detrás de errores ni botones |

Coreografía: retrato íntimo → presentación respirada → fecha como cambio de escala → recorrido de celebración → pausa práctica → memoria fotográfica → respuesta personal.

**Gates creativos:** la transformación de la misma imagen, el espacio transferido a la fecha y el retorno del recorte en la galería deben seguir distinguiendo el recorrido al cambiar paleta/nombre. Reutilizar el arco de #353 conserva su continuidad intencional; no obliga a copiar sus 250svh ni a repetirlo en todos los bloques. Estas son hipótesis de dirección: se aceptan mediante navegador y recorrido completo, no mediante este documento.

## Inspección actual y consecuencias

Base inspeccionada: `origin/main` en `6ea7db0`, prototipo en `8c3e52f`. Contratos vigentes: [arquitectura de invitaciones](../invitation-architecture.md), [ADR-0031](../adr/0031-template-production-consolidation.md), [ADR-0032](../adr/0032-confirmed-production-settings.md), catálogo, Kit y templates versionados. El diseño histórico de Shared Runtime es evidencia de su contrato, no una receta para ampliar su motor.

| Superficie | Hallazgo reproducible en el código | Decisión |
| --- | --- | --- |
| Templates | Rosa, XV romántico y Luz tienen compiler/schema/proyección propios; Shared conserva su composición histórica | Crear `src/invitations/templates/xv-cinematic/v1/`; conservar releases anteriores |
| XV romántico | `schema.ts` limita assets a un hero; el manifest no admite gallery | No convertir v1 en otra experiencia ni prometer galería por importar un componente |
| Assets canónicos | `compiler/canonical.ts` admite hero/gallery/decoration; exige identidad/orden únicos, scope y consentimiento | Consumir esta fuente; definir límites de galería y referencias en la nueva release, no URLs persistidas alternativas |
| Countdown | Hay vista cerrada y `useCountdown`; fecha textual separada | Reutilizar cálculo o vista si encaja; no duplicar reloj |
| Momentos | `kit/moments/Moments.tsx` conserva orden temporal y mapas por momento | Reutilizar si respeta la coreografía; composición visual local cuando no encaje |
| Gallery | Primitiva con selección y Escape, sin gestión completa de foco del diálogo | Resolver comportamiento accesible local en la release; no refactorizar todo el Kit |
| RSVP | `NoviRsvp` usa token de la petición; contrato excluye WhatsApp simultáneo y requiere grants | Reutilizar; probar token válido/inválido, cupos, respuesta, reintento y aislamiento |
| Recipe | `productionSettings.ts` permite solo familias/ajustes exactos registrados | Integrar selección confiable explícitamente; no inferirla de readiness, demo o assets |
| Publicación | Generar → preview → aprobar → publicar, con fingerprints y snapshot público independiente | Integrar el renderer en el recorrido existente; no construir un publicador paralelo |

El catálogo marca las composiciones editoriales como `study-only`: inspiran ritmo, no son imports permitidos. Hero del Kit resuelve una estructura distinta; la apertura cinematográfica seguirá siendo local. Las capacidades de la nueva release deben corresponder a renderer + fuente + permiso + fallback probados.

## Herramientas y conocimientos

La skill registrada de animación en `.atl/skill-registry.md` es `framer-motion`; en el package actual no están instalados Motion ni GSAP. Su guía aporta gestos, variantes y reduced motion, pero no dirección cinematográfica. No se adopta de forma mecánica su preferencia por springs ni su lista de will-change: la curva debe responder al plano y el coste se mide. Las skills de motion de Figma disponibles en la sesión sirven para traducción/edición de animaciones de un archivo Figma; no sustituyen dirección de movimiento ni se requieren sin ese artefacto.

Faltan en la guía actual: partitura entre secciones, continuidad de imágenes, pausas de lectura, relación scroll/progreso/reversión, presupuesto ambiental, recortes intermedios, degradación de sticky y revisión temporal. La extensión opcional `core/cinematic-motion.md` cubre esas decisiones sin copiar manuales ni instalar una nueva skill.

**Tecnología propuesta:** CSS para estados y ambiente; evaluar GSAP + ScrollTrigger para apertura→fecha y la secuencia fotográfica si sus timelines eliminan coordinación manual frágil. El prototipo actual prueba que dos escenas pueden resolverse con rAF; no demuestra que ese enfoque sea el mejor para toda la invitación. Comparar una transición representativa, limpieza al desmontar/cambiar breakpoint, coste JS y perfil de scroll antes de añadir la dependencia. Si nativo mantiene claridad y calidad, conservarlo. No añadir Motion y GSAP para el mismo trabajo; no usar WebGL, Three.js, ScrollSmoother ni un scene engine.

Referencias técnicas consultadas: [ScrollTrigger](https://gsap.com/docs/v3/Plugins/ScrollTrigger/) y [Motion scroll animations](https://motion.dev/docs/react-scroll-animations). La elección responde a la secuencia concreta; ninguna librería acredita por sí sola calidad visual o fluidez.

## Unidades revisables y salida de `/dev`

| Unidad | Entregable / criterio de cierre | Dependencias |
| --- | --- | --- |
| U1 · Skill y plan | Guía condicional enlazada, validación de referencias y del skill; PR documental independiente | Este brief; no necesita merge de #353 |
| U2 · Composición completa | Vista de `xv-cinematic/v1` con apertura, presentación, fecha, momentos, detalles, secuencia fotográfica y cierre; fixtures abundante/reducido; primera revisión visual y decisión medida de tecnología | U1 como guía; portar selectivamente ideas de #353 sin importar su ruta dev |
| U3 · Funcionalidades | Countdown, mapas, detalles, galería accesible y RSVP reales con fuentes canónicas, grants y fallbacks; pruebas de conducta | U2; reutilizar Kit sin permisos ficticios ni nuevas fuentes de datos |
| U4 · Release/lifecycle | Manifest, schema, compiler, project, guards/unions, registro literal, generación, proyección y publicación integrados; recipes privadas exactas en código y pruebas | U2/U3; contratos nuevos solo de esta release, sin alterar v1 ajenas |
| U5 · Verificación final | Recorrido de operador e invitado contra servicios locales; capturas/traza/vídeo, comprobación móvil y regresión de otras releases; PR listo para aceptación humana | U4 y entorno local aislado cuando sea necesario |

Cada unidad lleva sus pruebas/documentación; si crece por encima del presupuesto de revisión se divide por comportamiento verificable, no por tipos de archivo. U2–U4 pueden usar una cadena de PRs; no se integran piezas incompletas en main. El preview de revisión puede usar un harness temporal, pero U4/U5 solo se cierran cuando el renderer funciona por las rutas y el loader normales de Novi. No se presenta `/dev` como entrega final.

Para U4 inspeccionar además las validaciones SQL/RPC de settings y selección antes de prometer integración sin cambios de DB. Esta U1 no las modifica ni acredita su compatibilidad con una release nueva. Si aparece un bloqueo contractual, documentar la decisión y el cambio mínimo necesario; no eludirlo con ajustes JSON o fallback a Shared. Cualquier migración futura necesita su revisión y validación local; ninguna operación de producción está autorizada.

Separar **release ejecutable** de **familia vendible**: no se añade Cinematic al catálogo público ni se conceden servicios para superar las pruebas. La selección para un proyecto local usará el camino confiable existente, sin bypass de autorización. La habilitación comercial queda para aceptación y decisión explícita posteriores.

## Validación y límites de evidencia

- Base estática completa antes de mejorar movimiento; textos/acciones disponibles con reduced motion, sin JS y con media fallida. Fixtures no se publican como evento real.
- Revisar 320/390/768/1440, alturas cortas, landscape, zoom, nombres largos y scroll en ambos sentidos. Capturar inicio/mitad/final de transiciones y recorrer todos los enlaces, diálogo y foco. Si sticky no cabe, usar flujo normal sin ocultar información.
- Definir presupuesto de imágenes/JS y medir carga, layout shifts, tareas largas, frames y coste de máscaras. Detener ambiente fuera de pantalla/en pestaña oculta; control de pausa. Evidencia bajo condiciones registradas, no promesas genéricas de 60fps.
- Baseline de implementación: lint, typecheck, unit y build; integración para lifecycle/assets/grants afectados y E2E para el recorrido real de generación/preview/aprobación/publicación/RSVP. Dos proyectos con distintos assets y grants; sin contaminación entre proyectos ni tokens en snapshot. Solo credenciales locales 127.0.0.1:553xx para pruebas DB.
- Comprobar invalidación de aprobación al cambiar fuentes, publicación exacta, assets opacos y conservación del snapshot publicado mientras se edita. Regresión de Rosa/XV romántico/Luz/Shared y rechazo de releases desconocidas.
- WebKit del prototipo estaba bloqueado por bibliotecas del sistema; resolver o reportar ese límite antes de declarar compatibilidad. Chromium emulado no verifica Safari/iOS físico ni rendimiento de móvil de gama media.

En U1 no cambian TS/CSS, runtime, dependencias, assets, DB ni configuración comercial. Su validación es documental y del skill; las suites de aplicación no se presentan como evidencia de esta guía. El servidor de #353 se conserva activo por petición del usuario.
