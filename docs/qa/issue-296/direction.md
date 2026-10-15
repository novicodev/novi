# Rosa ceremonial @1 — dirección y contrato de revisión

Fuente: #296, referencia Astro `demos/rosa-ceremonial`. Solo fixtures sintéticos;
ningún dato de la demo se convierte en datos de cliente. Los hechos y el texto
aprobado vienen de RuntimeFacts; preferencias visuales son settings privados.
Mapa y RSVP requieren payload válido y acceso vigente. Arte demo sin licencia
comercial acreditada: no se registra ni se copia a la release.

## Artefacto creativo

- Tesis: una tarjeta ceremonial de XV, enmarcada por flores y tul, que se abre
  visualmente hacia una bienvenida editorial y termina en una carta malva.
- Tono: íntimo, luminoso, celebratorio; el nombre domina sobre la información.
- Hero: caligrafía sobre un centro respirable, flores periféricas asimétricas.
- Ritmo: portada alta → bienvenida en dos voces → fecha monumental sobre rosa
  → secuencia lineal breve → lugar dividido → sobre estático → cierre malva.
- Media: arte floral versionado como base; una foto consentida puede ocupar un
  panel del hero, con focal cerrado; el texto conserva su superficie legible.
- Tipografía: caligrafía para nombre, serif editorial para pausas, sans para
  lectura y mono para metadatos. Dos parejas cerradas, sin fuentes arbitrarias.
- Firmas: marco/tul, fecha grande, secuencia ceremonial, sobre y cierre malva.
- Evitar: cards intercambiables, mapas ficticios, navegación comercial, texto
  biográfico inventado, animación de apertura y wrappers de contenido ausente.

## Coreografía y gates

En móvil las dos voces se apilan sin cambiar el orden semántico. El nombre largo
se parte por palabras y escala; nunca se trunca. A tiene ceremonia + recepción;
B solo recepción. Cada bloque opcional desaparece completo; la numeración se
deriva de los bloques presentes. La fecha, lugar y cierre sostienen B.

No pasa por landing genérica: fecha y secuencia ceremonial gobiernan el ritmo;
no tiene navegación comercial. La semejanza con Rosa Astro es explícita y
requerida por #296, no herencia accidental de otra invitación.

## Estrategia de componentes

Reutilizar RuntimeFacts, contenido canónico, autorización de media, helper de
WhatsApp y hook de countdown. Vistas, CSS y arte propios de Rosa. No usar
CompositionPlan/SectionFrame ni el resolver de mundos. El sobre es estático.
La misma proyección se usa en preview autenticado y carga pública.

Aceptación visual comercial: pendiente de revisión humana de capturas A/B y
Astro en 320/390/768/1440. Un build no acredita fidelidad.
