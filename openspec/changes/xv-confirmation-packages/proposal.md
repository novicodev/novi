# Paquetes XV por nivel de confirmaciones

Los paquetes `basico` y `premium` conservan sus UUID, precio y slug, pero se
presentan como **Invitación** y **Confirmaciones**. Comparten contenido,
plantillas y recursos; solo cambia el canal RSVP y las capacidades operativas.

- Invitación usa `whatsappRsvp`.
- Confirmaciones usa `noviRsvp`, `guestManagement` y `giftRegistry`.
- `gifts` es información editorial común; `giftRegistry` habilita, pero no
  obliga, la futura Mesa de regalos Novi.

La Mesa de regalos real (productos, pagos, envíos y recordatorios) queda como
trabajo posterior y explícitamente fuera de este cambio.
