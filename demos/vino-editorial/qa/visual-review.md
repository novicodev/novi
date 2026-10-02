# Revisión visual y de red — Vino editorial

## Dirección verificada en el código

La copia mantiene la secuencia y el ritmo de la invitación fuente: portada tipográfica; bienvenida editorial; fecha destacada con cuenta regresiva; paneles de detalles; gesto visual de sobre; y cierre con una acción comercial. Esta descripción se deriva de la estructura Astro y aún no sustituye una comparación visual del render. La familia se diferencia del tul floral rosa y malva descrito en la demo Rosa ceremonial y de las superficies de papel, piedra y tinta identificadas para Tierra editorial: Vino usa una base vino rosada, oro rosa y la escala del nombre como gesto dominante.

Diferencias intencionales requeridas por el issue y el saneamiento:

- La portada conserva ahora el hero floral de la invitación original, convertido localmente a WebP y usado como fondo del hero y de la miniatura.
- La dirección se corrigió hacia una lectura más rosada, manteniendo el hero geométrico, el marfil y los acentos de oro rosa; el nombre mantiene el gesto tipográfico protagonista.
- Se sustituyeron los datos de la fuente por `alma-xv-v1` y copy ficticio adaptable.
- El bloque con dirección incluye un mapa ilustrado de muestra sin vínculo; se retiraron teléfono y música.
- El cierre conserva la confirmación por WhatsApp como vista local sin envío y después lleva al request comercial de Vino editorial y al enlace de regreso a su familia.

## Verificación local

- `pnpm -C demos/vino-editorial run build`: aprobado; `astro check` reportó 0 errores, 0 warnings y 0 hints, y Astro generó la página estática.
- La previsualización local responde en el prefijo `/invitaciones/vino-editorial/demo` y sirve el hero WebP bajo `/invitaciones/vino-editorial/demo/assets/`.
- Búsquedas de texto en la demo: no se encontraron los nombres, teléfono, mapa, WhatsApp, música, lugar ni endpoints identificados en la invitación fuente.
- El código incluye una importación de fuentes desde `fonts.googleapis.com`; sus familias y licencias SIL OFL están documentadas en `README.md`.
- Vercel Production independiente `novi-demo-vino-editorial` está `READY`; la página bajo `/invitaciones/vino-editorial/demo` y el asset hero prefijado respondieron HTTP 200 en la verificación anterior.
- `NOVI_DEMO_VINO_EDITORIAL_ORIGIN` está configurada en Production y Preview del proyecto `novi`. El deployment de `invitanovi.com` consultado todavía devuelve 404 en la ruta demo, por lo que falta generar y comprobar un deployment de Novi que consuma la variable.
- La captura local con Chromium respondió HTTP 200 a 390 px y 1440 px, sin overflow horizontal. Las evidencias están en [qa/390px.png](390px.png) y [qa/1440px.png](1440px.png).
- La confirmación local se abrió correctamente y mostró el texto de muestra sin enviar mensajes; los enlaces comprobados fueron `#celebracion`, `/request?design=vino-editorial` y `/invitaciones/vino-editorial`.
- La miniatura actualizada es `public/portfolio/vino-editorial.webp`, 800 × 1000 WebP, derivada del hero renderizado con el asset floral original y sin toolbar de desarrollo.

## Pendientes de publicación

Queda pendiente comprobar el rewrite y los assets desde un nuevo deployment Preview de Novi. Esta revisión cubre el render local, los controles y los enlaces de la demo; no declara validado el deployment público ni la revisión de Network en producción.
