# Revisión visual y de red — Vino editorial

## Dirección verificada en el código

La copia mantiene la secuencia y el ritmo de la invitación fuente: portada tipográfica; bienvenida editorial; fecha destacada con cuenta regresiva; paneles de detalles; gesto visual de sobre; y cierre con una acción comercial. Esta descripción se deriva de la estructura Astro y aún no sustituye una comparación visual del render. La familia se diferencia del tul floral rosa y malva descrito en la demo Rosa ceremonial y de las superficies de papel, piedra y tinta identificadas para Tierra editorial: Vino usa planos vino profundos, oro rosa y la escala del nombre como gesto dominante.

Diferencias intencionales requeridas por el issue y el saneamiento:

- La portada floral histórica, sin evidencia de autoría o licencia, se reemplazó por un marco geométrico vectorial original de Novi en tonos vino y oro rosa.
- La dirección pasó de rosados claros a superficies vino profundo, marfil y acentos de oro rosa; el nombre mantiene el gesto tipográfico protagonista.
- Se sustituyeron los datos de la fuente por `alma-xv-v1` y copy ficticio adaptable.
- El bloque con dirección y mapa se convirtió en una ubicación de muestra sin vínculo; se retiraron RSVP/WhatsApp, teléfono y música.
- El cierre conserva su lugar y ahora lleva al request comercial de Vino editorial y al enlace de regreso a su familia.

## Verificación local

- `pnpm -C demos/vino-editorial run build`: aprobado; `astro check` reportó 0 errores, 0 warnings y 0 hints, y Astro generó la página estática.
- La previsualización local responde en el prefijo `/invitaciones/vino-editorial/demo` y sirve el SVG bajo `/invitaciones/vino-editorial/demo/assets/`.
- Búsquedas de texto en la demo: no se encontraron los nombres, teléfono, mapa, WhatsApp, música, lugar ni endpoints identificados en la invitación fuente.
- El código incluye una importación de fuentes desde `fonts.googleapis.com`; sus familias y licencias SIL OFL están documentadas en `README.md`.
- Vercel Production independiente `novi-demo-vino-editorial` está `READY`; la página bajo `/invitaciones/vino-editorial/demo` y el SVG prefijado respondieron HTTP 200.
- `NOVI_DEMO_VINO_EDITORIAL_ORIGIN` está configurada en Production y Preview del proyecto `novi`. El deployment de `invitanovi.com` consultado todavía devuelve 404 en la ruta demo, por lo que falta generar y comprobar un deployment de Novi que consuma la variable.

## QA pendiente

No se pudo abrir un navegador en esta sesión: CUA informa que no hay superficies de navegador disponibles. Por eso siguen pendientes las capturas y comparación del render fuente/demo a 390 px y 1440 px, el recorrido de todos los controles/enlaces y la inspección de Network. También queda pendiente comprobar el rewrite y los assets desde un nuevo deployment Preview de Novi. No se declara aprobada la fidelidad visual ni la revisión de red hasta guardar esa evidencia.
