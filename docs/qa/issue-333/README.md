# #333 · Animation Playground

## Brief y dirección antes de implementar

Hechos: spike #333, dos experiencias independientes, datos sintéticos autorizados
por el issue. No representa un evento real. Iniciales A/B, sin fecha, lugar,
contactos, fotografías, música o enlaces de clientes. Preferencia: papelería que
ocupa la pantalla, profundidad y continuidad hasta el Hero.

Tesis: convertir la pantalla en el propio objeto de papel. Tono: curiosidad,
intimidad y pausa. Hero: una composición tipográfica única, revelada por la
retirada física del material. Ritmo: quietud → sello → gesto material → descanso.
Fotografía: ausente deliberadamente; arte SVG original y textura CSS local.
Tipografía: serif grande para el destino, microtipografía espaciada para el objeto.
Firmas: sello de lacre, solapa triangular en profundidad y carta ascendente en
letter; bisagras verticales seguidas de pliegue horizontal en fold.
Evitar: sobre pequeño dentro de tarjeta, fades equivalentes, textos duplicados,
3D ornamental sin función y hechos de clientes.

Coreografía letter: sobre hasta los bordes → sello se desprende → solapa gira →
carta sale del bolsillo → carta se expande hasta los bordes → Hero continuo.
Coreografía fold: papel hasta los bordes → sello cede → caras laterales se abren
hacia fuera → caras horizontales se despliegan → Hero continuo.
En móvil la geometría sigue el viewport, sin reducir el objeto a una tarjeta.

Gates creativos: la identidad reside en la geometría e interacción material,
por lo que cambiar colores/nombres no lo convierte en landing genérica. Las dos
secuencias derivan del brief y tienen ejes/oclusiones propios; no replican una
composición anterior por disponibilidad de componentes.

## Descubrimiento y frontera

Base: origin/main f9dc343. Inspeccionados AGENTS, skill y adapter, arquitectura,
catálogo, Kit Reveal, previews /dev y búsqueda de aperturas actuales. No hay
apertura envelope ejecutable en los templates actuales: los sobres encontrados
son decoración de regalos. Reveal usa IntersectionObserver y reduced-motion;
no sirve para articular pliegues. Hero del Kit es estructura compartida de releases;
este fixture y su materialidad quedan locales. No cambia Kit/runtime/templates.
#163 sigue abierto y exige presets/grants cerrados. #184 sigue diferido.

GSAP no estaba instalado; Motion tampoco (las menciones en OpenSpec son planes,
no dependencia ejecutable). El spike añade solo GSAP como devDependency, sin
plugins, para explorar la hipótesis pedida de timeline + SVG + CSS 3D. No necesita
Rive ni Three. Cleanup por timeline.revert según
[documentación oficial](https://gsap.com/docs/v3/GSAP/Timeline/revert%28%29/).
La ruta devuelve notFound fuera de development y no tiene enlace comercial.
No hay persistencia, DB, snapshot, configuración de clientes ni nueva capacidad.

## Ejecutar

```sh
pnpm install --frozen-lockfile
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55321 \
NEXT_PUBLIC_SUPABASE_ANON_KEY=local-playground-placeholder pnpm dev --port 3333
# En otra terminal; requiere navegadores y dependencias del host de Playwright:
pnpm exec playwright install chromium webkit
node scripts/qa/animation-playground.mjs
```

Abrir <http://localhost:3333/dev/animation-playground>. El proxy global necesita
URL/key con formato válido incluso para esta ruta estática: esos valores son
placeholders de loopback, no credenciales alojadas. No hace falta Supabase activo
ni seed; no se consulta información de eventos. El selector está en «Laboratorio».
El sello o Reproducir comienzan la secuencia. Reiniciar vuelve al estado inicial;
Escape/Ver contenido/Omitir la terminan. Cambiar de variante o duración revierte
la timeline. Cambiar orientación durante playback lo cancela, liberando contenido.
No se altera overflow del body ni se instala una trampa de foco.

## Comparativa y decisión del spike

| Criterio | letter-reveal | fold-reveal |
| --- | --- | --- |
| Identidad | Sobre triangular, lacre, carta que emerge y llena la pantalla | Papel continuo, bisagras laterales y después horizontales |
| Calidad visual observada | Lectura del objeto más inmediata; conserva bolsillo y oclusión durante la extracción | Más abstracto; el cruce de ejes es claro en movimiento, menos evidente en una captura |
| Complejidad | Mayor: orden de solapa/carta/bolsillo y escalado final | Menor: cuatro caras y dos pares de bisagras |
| Coste específico | SVG inline y cinco superficies CSS, sin assets remotos | Cuatro superficies CSS; sin modelo 3D |
| Riesgo móvil | Solapa y carta altas, sombras rasterizadas | Mayor área de caras en perspectiva; cuidar el tiempo entre ejes |
| Siguiente paso | Revisión humana de materialidad y ritmo | Revisión humana del gesto, especialmente en paisaje |

**Recomendación: conservar ambas para iteración/revisión visual, sin integrarlas
a producción todavía.** No hay limitación geométrica demostrada que justifique
Rive/Three. No se comparó contra Motion porque no está instalado. GSAP resuelve la
secuenciación solicitada, pero su coste debe contrastarse con una implementación
CSS/WAAPI si se decide un preset productivo mínimo; este spike no añade otro motor.

Refinamientos tras inspección: carta inicialmente descentrada al escalar → centrado
geométrico; fondo del sobre ocultaba el Hero durante la salida → retirarlo después
de expandir; pausa plana entre pares de pliegues → superponer antes los dos ejes;
gestos sobre el objeto → touch-action:none local sin bloqueo persistente del body.

A #163 podrían derivar **los gestos/presets cerrados y su equivalente estático**,
no los sliders del laboratorio. Antes hacen falta grants, compatibilidad por
release, ownership de duración, schema/capability tests y prueba de carga sin grant.
#184 sigue diferido: cualquier gate requiere demanda y decisión explícita sobre
acceso directo, foco/deep links/no-JS/analytics. El spike no lo reactiva.

## Evidencia y límites

Las capturas `evidence/*-{320,390,768,1440}.jpg` registran reposo; `*-mid.jpg`
registra transición y `*-hero-*.jpg` el destino. Videos cortos:
[letter-reveal](evidence/letter-reveal.webm) y [fold-reveal](evidence/fold-reveal.webm).
La matriz ejecutable y los resultados están en
[scripts/qa/animation-playground.mjs](../../../scripts/qa/animation-playground.mjs)
y [evidence/results.json](evidence/results.json).

Entorno: Linux, Playwright 1.62.1, Chromium 151.0.7922.34 / Pixel 7 emulado y WebKit 26.5 /
iPhone 13 emulado. Capturas con DPR 1 para comparar geometría; no representan la
rasterización ni GPU de un teléfono real. Se inspeccionan capturas, transición y
Hero en 320/390/768/1440; se ejercita cambio a paisaje 844×390 durante playback.
WebKit usa WPE en Linux, **no el binario Safari de iOS**. No se ejecutó en teléfonos
reales. Esa comprobación y aprobación estética humana siguen recomendadas antes de
promover el diseño. Los tiempos rAF son una muestra de laboratorio, no un benchmark
ni prueba de fluidez a 60 fps en dispositivos reales.

El host carecía de libavif16/libevent/libgav1/libyuv: se descargaron paquetes
Ubuntu y extrajeron en /tmp/novi333-browser-libs sin sudo. El wrapper temporal de
WebKit preserva esa ruta de librerías y se pasa con
PLAYGROUND_WEBKIT_EXECUTABLE=/tmp/novi333-webkit.sh; LD_LIBRARY_PATH apunta a los
paquetes extraídos. En un host con dependencias Playwright completas no se requiere.

GSAP 3.15.0 minificado: 72.927 bytes, gzip 28.420 bytes (core+CSSPlugin de la
distribución; referencia aproximada, no delta medido de bundle Next). El código
solo se importa desde la ruta dev, que responde 404 en producción. El archivo
puede existir entre los chunks compilados: no equivale a una capacidad productiva.
No se midió un bundle productivo de una invitación con estos presets porque no
existe esa integración.

## Validación realizada · 2026-11-04

- `pnpm install --frozen-lockfile`: correcto; `pnpm add -D gsap`: solo GSAP 3.15.0.
- `pnpm lint`: exit 0; 13 warnings preexistentes fuera de este cambio.
- `pnpm exec eslint src/app/dev/animation-playground scripts/qa/animation-playground.mjs`: exit 0, sin warnings.
- `pnpm typecheck`: exit 0.
- `pnpm test`: primera ejecución junto a lint/typecheck/build produjo dos timeouts
  de 5 s en tests existentes (requests-ui y BriefScreen), 1561/1563 correctos.
- `pnpm test --maxWorkers=2`: **199 archivos / 1563 pruebas correctas**, 22,19 s.
- `pnpm build` con los placeholders loopback arriba: exit 0. Una ejecución anterior
  quedó interrumpida durante TypeScript al cambiar el contexto de la sesión;
  no se usa como evidencia de éxito. La ejecución final completó compilación,
  TypeScript, prerender y trazas.
- `node scripts/qa/animation-playground.mjs` (con wrapper/libs descritos): exit 0;
  16 combinaciones engine×variante×ancho, replay y sin overflow; ambos engines
  pasan doble clic, reset/cambio de variante durante playback, Escape/Enter,
  orientación, none, omitir/foco, hash directo, reduced-motion y no-JS. Sin pageerrors.
- `pnpm start --port 3344` y comprobación browser HTTP: ruta dev devuelve **404**;
  el Hero sintético no se renderiza en producción.
- `git diff --check`: correcto. Main conserva exactamente sus cambios ajenos.

Muestra rAF Chromium con viewport móvil: letter 317 intervalos, p95 16,7 ms,
máximo 16,8 ms; fold 315 intervalos, p95/máximo 16,8 ms. No se observaron saltos
persistentes ni bloqueo de scroll en los flujos probados. Los intervalos no miden
rasterización, frames realmente presentados ni GPU física; falta observación en
hardware real. No se afirma validación Safari/iOS nativa ni certificación de FPS.

No se ejecuta la suite E2E productiva con seed/DB: este laboratorio no participa
de recorridos comerciales, y se prueba con un harness dev independiente sin
credenciales ni escrituras de base de datos. No hay migraciones, RLS, Storage,
variables de producción nuevas ni cambios de templates/snapshots/publicación.

## Refinamiento material posterior

Se conservaron las geometrías. Textura SVG anisotrópica local por cara, luz
superior izquierda, bordes de contacto y sombreado animado de pliegues. Lacre
oliva con contorno asimétrico, luces localizadas e iniciales hundidas; respuesta
hover/focus y compresión breve al activar. Carta con aceleración simétrica y
sombra de solapa progresiva. Duración inicial reducida a cuatro segundos.
Jerarquía superior principal/secundaria e indicación junto al sello.
Lint del componente y TypeScript correctos; evidencias regeneradas con el harness.
Revisión inicial 320: mejor jerarquía y volumen; el lacre aún es una aproximación
CSS, sin deformación física. Pendiente aprobación estética humana y hardware móvil.
