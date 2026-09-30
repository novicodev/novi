# Demo Novi — Ritual dorado

Copia Astro independiente basada en la composición aprobada de la invitación histórica. El proyecto histórico permanece intacto y su historial Git no forma parte de esta demo.

## Composición y saneamiento

Conserva el recorrido de la fuente: portada teatral a pantalla completa, relato e invitación, fecha con cuenta regresiva, ubicación, detalles y cierre comercial. Mantiene los cambios de ritmo entre superficies oscuras y claras, una apertura tipográfica central, transiciones por revelado y el énfasis azul y dorado; su motivo rector es un portal ceremonial geométrico.

Los datos visibles son copias locales de `alma-xv-v1`: Alma, Mis XV, 16 de octubre de 2027, 7:00 p. m., Jardines del Alba · Medellín, Familia Rivera y `Demostración Novi · datos ficticios`. No hay dependencia de runtime con el fixture.

- Se retiraron identidad y copy real, referencias reconocibles del proyecto fuente, el mapa, enlaces de navegación real, contactos de RSVP, formularios, música, reproducción, analítica y conexiones externas. El RSVP visible abre una vista local del mensaje de WhatsApp sin envío.
- Se retiraron el código de vestimenta y el regalo, que no están en el fixture. El espacio de detalles conserva su posición y proporción, y ahora presenta la gramática visual azul y oro de Ritual dorado.
- Los recursos gráficos heredados sin evidencia de licencia fueron sustituidos por `public/assets/ritual-portal.svg`, dibujo vectorial original de Novi para esta demo. No usa fotografías, siluetas, personajes ni material de terceros.
- El CTA lleva a `/request?design=ritual-dorado`; el regreso lleva a `/invitaciones/ritual-dorado`.
- El arte mantiene el lenguaje ceremonial azul y dorado con un umbral arquitectónico y luz puntual; no usa luna, cielo estrellado ni neblina como motivo principal.

## Tipografías

Cormorant Garamond, Montserrat y Parisienne se cargan desde Google Fonts; las tres están publicadas bajo SIL Open Font License 1.1 en el repositorio de Google Fonts: [Cormorant Garamond](https://github.com/google/fonts/tree/main/ofl/cormorantgaramond), [Montserrat](https://github.com/google/fonts/tree/main/ofl/montserrat) y [Parisienne](https://github.com/google/fonts/tree/main/ofl/parisienne). Se mantienen respaldos de sistema.

## Ruta y ejecución

- Base Astro: `/invitaciones/ritual-dorado/demo`
- Canonical: `https://invitanovi.com/invitaciones/ritual-dorado/demo`
- Instalar: `pnpm install --ignore-workspace`
- Construir: `pnpm build`
- Previsualizar: `pnpm preview --host 127.0.0.1 --port 4332`

La revisión de fidelidad, los cambios intencionales y la comprobación de red están en [qa/visual-review.md](qa/visual-review.md). La revisión humana de propiedad intelectual requerida por el Issue sigue pendiente antes del cierre/publicación.
