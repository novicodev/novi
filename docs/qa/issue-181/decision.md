# Segunda dirección reutilizable (#181)

## Referencia y hechos

Se inspeccionó la implementación Astro local `invitacion-isabella-xv/src/pages/index.astro`, sus estilos y recursos. Es referencia, no fuente de assets redistribuibles. El caso solicitado distingue celebración y transporte. La instrucción actual fija celebración a las 19:00; Astro conserva 19:30. No se migra ni corrige ese proyecto. Nombres, contactos, enlaces, fotografías y fechas reales no entran en fixtures ni en código del template.

## Dirección y coreografía

Tesis: una invitación como papelería floral que se despliega desde una portada íntima hasta un encuentro compartido. Tono delicado y cálido. Hero: caligrafía sobre centro claro y flores periféricas; fotografía independiente, sin arco. Ritmo: bienvenida editorial asimétrica, fecha monumental con cuenta regresiva, retrato en pausa, lugar compacto, recorrido vertical de transporte, vestuario y regalos con superficies propias, confirmación oscura y despedida clara. Tipografía: caligrafía para nombre, serif para fecha y titulares, sans para acciones, mono para metadatos. Fotografía consentida con foco acotado, dimensiones reservadas, fallback legible. Firmas: flores periféricas, día monumental, ruta de encuentro a destino y sobre estático. Evitar cards uniformes, texto encima de rostros, contenido inventado y secciones vacías.

Portada floral → bienvenida opcional → fecha y countdown contratado → fotografía opcional → celebración/ceremonia → transporte opcional → vestuario/regalos/notas opcionales → confirmación ejecutable → despedida.

Gates: no se comporta como landing genérica al retirar color/fuentes; conserva fecha monumental y narrativa de invitación. La relación con Rosa es deliberada por la referencia, pero cambia hero, composición del retrato, detalle de fecha, tratamiento del lugar y separación de contenido práctico. Esto justifica `xv-romantico@1`, identidad genérica, sin modificar el JSX/CSS ni los snapshots de `rosa-ceremonial@1`.

## Implementación

Composición/CSS locales; reutilizar compiler canónico, schemas de contenido/capabilities/assets, countdown engine, Reveal y WhatsApp. No importar otro template para compilar ni renderizar. Contrato opcional de transporte estructurado compartido entre captura y nueva release; su presentación es local. No modificar la semántica publicada de Rosa/Shared. Familia comercial nueva explícita, settings cerrados y confirmados; jamás inferir el diseño desde nombre, slug, brief o fotografía.
