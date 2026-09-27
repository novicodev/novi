# Demo Novi — Jardín encantado · XV

Copia independiente y curada de la invitación Astro XV, para mostrar en el catálogo de Novi. Mantiene la secuencia, jerarquía tipográfica, composición inmersiva, paleta, transiciones y ritmo editorial de la invitación fuente. Los datos del evento son ficticios; la copia no modifica el proyecto original.

## Curaduría

- Conserva la portada de pantalla completa, la apertura de invitación, la introducción, los datos y cuenta regresiva, la ubicación, RSVP, galería y cierre.
- Usa el fixture alma-xv-v1: Alma, Mis XV, 16 de octubre de 2027, Jardines del Alba · Medellín y Familia Rivera.
- Reemplaza la fotografía personal de portada y cierre por el arte vectorial original de Novi public/portfolio/jardin-encantado.svg, copiado como public/assets/jardin-hero.svg.
- Sustituye el mapa por una ilustración de muestra. Los CTA de RSVP y fotos son visuales y deshabilitados; no recogen ni envían datos.
- No incluye identidades, retratos, direcciones exactas, teléfonos, enlaces de invitados, mapa, audio, QR remoto, analytics, Supabase ni endpoints del proyecto original.
- Mantiene las fuentes web de Google que ya usa la invitación fuente para preservar la tipografía; el CSS conserva familias locales de respaldo.

## Rutas y desarrollo

Astro genera los recursos bajo /invitaciones/jardin-encantado/demo/. En Vercel, vercel.json reescribe ese prefijo a la salida estática y aplica caché inmutable a recursos con hash.

- Instalar: pnpm install
- Build: pnpm build
- Preview: pnpm preview --host 127.0.0.1 --port 4321
- Canonical: https://novi.com.co/invitaciones/jardin-encantado/demo
- Volver al diseño: /invitaciones/jardin-encantado
- Elegir este diseño: /request?design=jardin-encantado
- Aviso: Demostración Novi · datos ficticios

La carpeta es un proyecto Astro independiente y conserva su raíz de Vercel propia.
