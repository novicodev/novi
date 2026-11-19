# Novi Cinematic · Estudio XV 01

Prototipo local de dos escenas, aislado en `/dev/xv-cinematic`. Su referencia de identidad es `xv-romantico@1`; no registra una nueva release ni modifica sus componentes. El [issue #352](https://github.com/novicodev/novi/issues/352) registra el brief de esta conversación como unidad de trabajo.

## Visualizar

Desde este worktree:

```bash
pnpm install --frozen-lockfile
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55321 NEXT_PUBLIC_SUPABASE_ANON_KEY=local-development-placeholder pnpm dev --port 3117
```

Abrir http://localhost:3117/dev/xv-cinematic. Deslizar en ambas direcciones o usar «Desliza para descubrir». «Ver sin movimiento» muestra las escenas en flujo normal. En producción la ruta devuelve 404; las capturas permiten revisar el resultado desde el PR.

## Dirección y coreografía

**Hechos:** se solicita un experimento de XV; no hay una persona, fecha, lugar ni fotografía de cliente. Alma es un nombre ficticio identificado en el cierre. No hay contactos ni acciones RSVP simuladas.

**Preferencias:** editorial romántico, jerarquía tipográfica, profundidad moderada, control del visitante y continuidad entre planos.

**Tesis creativa:** una flor como metáfora visual de comenzar una etapa. El retrato floral contenido en un arco se abre para convertirse en la ilustración del siguiente capítulo. Se conserva la sensibilidad rosa/marfil de XV romántico, llevada a vino profundo y papel cálido.

**Tono y momento protagonista:** expectativa íntima; nombre de gran escala que atraviesa el borde fotográfico, revelado con una máscara breve. La fotografía es una naturaleza muerta editorial, no un retrato atribuido a una quinceañera.

**Ritmo:** arco contenido y nombre → desplazamiento del mismo plano fotográfico → retirada del nombre → apertura del papel y lectura. El primer gesto tipográfico dura 1,1 s; toda la transición posterior responde al scroll y es reversible. No hay scroll secuestrado ni espera para navegar.

**Fotografía y tipografía:** Cormorant local, romanas grandes e itálicas para la segunda voz; fotografía desaturada con recorte y luz localizada detrás del nombre. En escritorio la imagen ocupa el plano izquierdo; en móvil pasa a una franja superior para proteger la lectura.

**Momentos distintivos:** nombre cruzando los límites del arco; transformación del arco en plano abierto sin cambiar la imagen; bienvenida apoyada en ese mismo plano. Se evitan partículas, zooms, música automática y movimiento ornamental.

**Originalidad:** la secuencia depende de transformar una sola imagen, no de apilar bloques Hero/Welcome con entradas equivalentes. El arco se relaciona con el lenguaje romántico existente; la transición entre planos y su coreografía permanecen locales.

## Inspección e implementación

Se verificaron las releases React `xv-romantico@1`, `rosa-ceremonial@1`, `luz-de-gracia@1` y Shared Runtime; existen además demos Astro de XV (Cielo, Jardín, Rosa y Vino). La arquitectura vigente usa templates versionados, CSS Modules, un Kit de comportamiento y runtime con allowlist exacta; los estilos responsive pertenecen a cada release. No se utiliza el antiguo directorio `src/templates`.

`xv-romantico@1` ofrece la referencia más próxima por su bienvenida editorial, fotografía y tipografía protagonista. Se inspeccionaron su proyección, fixtures, renderer, pruebas y registro, además del catálogo y las primitivas Hero, Reveal, Countdown y RSVP. No se importan porque estas dos escenas requieren otra composición y no ejecutan capacidades comerciales. El runtime, la publicación, los assets de clientes y los formularios quedan fuera de la escritura.

No hay GSAP/Motion en el package actual. Reveal resuelve entradas discretas, no una transformación continua. Dos variables CSS actualizadas mediante un único requestAnimationFrame por evento bastan aquí; GSAP/ScrollTrigger no justifican una dependencia nueva para este recorrido. Se usan sticky nativo, clip-path y transform. No hay motor de escenas ni nuevos contratos.

La base HTML muestra todo en flujo normal. Reduced motion, el control estático y alturas de hasta 680 px conservan esa presentación. Los planos ocultos se excluyen temporalmente del foco mediante inert. La imagen reserva espacio, tiene carga prioritaria, formato WebP de aproximadamente 195 KB y respaldo neutro; no hay solicitudes externas de fotografías. La fuente reutiliza el archivo local y su licencia OFL existente.

Fotografía de muestra: [archivo Unsplash](https://images.unsplash.com/photo-1525310072745-f49212b5ac6d), descargado el 19-11-2026; [licencia Unsplash](https://unsplash.com/license), permite descarga, modificación y uso comercial/no comercial. No constituye un asset autorizado de un cliente.

## Evidencia de revisión

| Móvil 390 px | Escritorio 1440 px |
|---|---|
| ![Apertura móvil](qa/390-opening.png) | ![Apertura escritorio](qa/1440-opening.png) |
| ![Transición móvil](qa/390-transition.png) | ![Transición escritorio](qa/1440-transition.png) |
| ![Capítulo móvil](qa/390-chapter.png) | ![Capítulo escritorio](qa/1440-chapter.png) |

La primera inspección encontró la flor cortada en el plano final y bajo contraste del nombre sobre papel claro. Se corrigieron el desplazamiento de la fotografía y la sombra localizada. Las alturas pequeñas pasan a flujo normal para evitar recortar información.

Validación reproducible de navegador, con el servidor de desarrollo activo:

```bash
pnpm exec playwright install chromium webkit
CINEMATIC_BROWSER=chromium node scripts/check-xv-cinematic.mjs
# Para incluir WebKit, omitir CINEMATIC_BROWSER.
```

Comprobar también el desplazamiento manual, inversión del recorrido y recorte en dispositivos reales. La emulación Linux no demuestra rendimiento en móvil de gama media ni Safari/iOS físico. No hay mediciones de FPS o CWV en hardware real. No se ejecutan integración de DB ni journeys comerciales: sus superficies no cambian.

Rollback: retirar únicamente la ruta `src/app/dev/xv-cinematic`, `public/experiments/xv-cinematic`, este documento/capturas y `scripts/check-xv-cinematic.mjs`. Sin cambios de entorno, DB, dependencias o assets comerciales.


Resultados locales del 19-11-2026: `pnpm lint` pasa con 13 advertencias existentes fuera del cambio; `pnpm typecheck` pasa; `pnpm test --maxWorkers=2` pasa (214 archivos, 1.752 pruebas); build con variables públicas locales pasa. HTTP de producción local: `/dev/xv-cinematic` devuelve 404. Chromium verifica 320/390/768/1440 × 900, scroll reversible, teclado, toggle estático, reduced motion y lectura sin JS; adicionalmente se verifica flujo estático a 320×568 y 844×390. WebKit descargado pero bloqueado por ausencia de `libevent-2.1-7t64` y `libavif16`; no se declara aprobado.
