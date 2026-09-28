# Checklist de saneamiento de demos del portfolio

Aplicar esta revisión a cada copia Astro antes de publicar o actualizar una demo P0. La fuente de los datos visibles es [alma-xv-v1](./fixtures/alma-xv-v1.json). Los demos copian sus valores localmente; no importan el archivo ni dependen de Novi en tiempo de ejecución.

## 1. Identidad y contenido

- [ ] La demo parte de una copia independiente y el proyecto histórico de cliente permanece intacto.

### Hechos fijos

- [ ] Los datos visibles provienen del fixture `alma-xv-v1`; sus valores se copian localmente y no se importan desde un paquete compartido.
- [ ] Los valores copiados coinciden con el JSON en portada, secciones, pies, captions, texto alternativo y contenido embebido.
- [ ] No se completan huecos con datos de clientes ni con datos inventados que parezcan reales.
- [ ] El aviso `Demostración Novi · datos ficticios` aparece de forma legible.

### Copy adaptable

- [ ] Títulos, invitaciones narrativas, dedicatorias y microcopy se adaptan al diseño sin cambiar los hechos fijos y siguen siendo claramente demostrativos.
- [ ] No quedan nombres, iniciales, fechas, teléfonos, conversaciones, listas de invitados, direcciones privadas, códigos de invitado, tokens ni enlaces personales del proyecto de origen.
- [ ] Si una pieza no tiene reemplazo autorizado, se elimina o se registra `Por reemplazar`; no se conserva como relleno.

## 2. Enlaces, ubicación y funciones

- [ ] Se revisaron todos los enlaces, botones, QR y redirecciones, incluidos `tel:`, `mailto:`, `wa.me`, WhatsApp, RSVP, mapas, rutas admin y URLs pegadas en copy.
- [ ] No queda un teléfono, dirección, pin, URL de mapas, código de invitado ni destino externo del cliente. La ubicación de muestra no activa navegación a una dirección real.
- [ ] Los formularios y controles que capturaban respuestas, confirmaciones, canciones o datos de invitados fueron retirados o convertidos en vistas locales claramente identificadas; no aceptan ni transmiten información. La confirmación por WhatsApp conserva su lugar visual sin número real.
- [ ] No hay referencias a Supabase, proyectos, claves, buckets, funciones, endpoints, variables de entorno, credenciales o archivos `.env` del proyecto histórico.
- [ ] No hay analytics, píxeles, etiquetas publicitarias, IDs de medición ni scripts de seguimiento.

## 3. Imágenes, audio, video y licencia

- [ ] Se abrió y revisó visualmente cada imagen, SVG, miniatura, fuente, video, audio, poster, captura y recurso embebido que se conserva; `rg` por sí solo no valida contenido visual.
- [ ] No aparecen personas, menores, nombres, invitaciones, placas, pantallas, documentos ni otros identificadores del proyecto de origen, incluso en fondos o fotogramas.
- [ ] Se revisaron nombres de archivo, metadatos y EXIF; se retiraron GPS, autoría o datos de cliente no autorizados.
- [ ] Cada asset retenido tiene procedencia y licencia comprobables: creación original de Novi o licencia explícita compatible con publicación comercial. Se conserva el registro o URL de evidencia junto al asset o en el README de la demo.
- [ ] Música, video, fuentes y embeds tienen autorización comercial verificada; si no, se eliminan. No se asume que un archivo local o un enlace público concede permiso.
- [ ] No quedan marcas, personajes, siluetas, frases, música, nombres, logotipos, tipografía distintiva ni otros elementos reconocibles de franquicias o terceros sin autorización.

## 4. Metadatos, archivos y búsqueda textual

- [ ] Title, description, canonical, Open Graph, Twitter cards, JSON-LD, manifest, sitemap, favicon, alt text y metadatos de medios describen solo la demo ficticia y su familia comercial aprobada.
- [ ] Se inspeccionaron también HTML, CSS, JavaScript, source maps, nombres de archivos, comentarios, documentos, `public/`, `src/` y archivos generados que se vayan a publicar.
- [ ] La búsqueda incluye datos de identidad conocidos del proyecto fuente y términos de privacidad/infraestructura; cada coincidencia se revisó, no solo el conteo.
- [ ] Una revisión del historial y archivos Git confirma que la copia pública no contiene secretos ni materiales privados heredados del repositorio fuente.

Ejecutar desde la raíz de la copia, reemplazando los marcadores por todos los identificadores reales encontrados durante el inventario privado de la fuente:

```bash
rg -n -i 'wa\.me|whatsapp|tel:|mailto:|supabase|analytics|pixel|token|secret|api[_-]?key|guest.?code|rsvp' . \
  --glob '!node_modules/**' --glob '!dist/**' --glob '!pnpm-lock.yaml'
rg -n -i '<nombre-origen>|<telefono-origen>|<dominio-origen>|<slug-origen>' . \
  --glob '!node_modules/**' --glob '!dist/**' --glob '!pnpm-lock.yaml'
find public src -type f | sort
```

Las búsquedas deben ejecutarse antes de generar artefactos y repetirse sobre la salida pública. No publicar los valores privados de búsqueda en este checklist ni en commits, logs o tickets.

## 5. Inspección visual y de red obligatoria

- [ ] Se revisó la demo completa en móvil (390 px) y escritorio (1440 px), incluidas todas las secciones, overlays, menús, reproductores, lightboxes y estados de interacción.
- [ ] Se abrió cada asset conservado a tamaño suficiente para encontrar texto o identidad no visible en miniatura.
- [ ] Con DevTools Network abierto, se recargó la demo y se probaron todos los controles. Las solicitudes van solo a recursos de la demo y dominios aprobados; no hay llamadas históricas a Supabase, APIs, analytics, formularios, medios ni mapas.
- [ ] Se verificó que no haya envío de datos al escribir en controles, enviar formularios, abrir RSVP, reproducir medios ni seguir enlaces.
- [ ] Se guardó evidencia revisable de la inspección visual y Network junto a la entrega de la demo (por ejemplo, capturas y una lista breve de dominios observados), sin exponer datos privados.

## Criterio de cierre

Publicar solo cuando todas las casillas estén comprobadas, las coincidencias textuales estén explicadas y no queden dudas de procedencia o autorización. Un build exitoso no sustituye la revisión visual, de licencia y de Network.
