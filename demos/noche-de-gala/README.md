# Demo Novi — Noche de gala

Copia comercial saneada del diseño editorial oscuro usado como referencia. El proyecto histórico de cliente no se modifica y esta demo nunca debe reutilizarse como la entrega de una nueva venta.

Para crear otra demo a partir de una invitación histórica, seguir el runbook [Crear una demo Astro para el portfolio](../../docs/creating-portfolio-astro-demo.md). Este proyecto es el ejemplo mínimo de configuración de subruta y retorno al funnel comercial.

## Desarrollo

```bash
pnpm install --ignore-workspace
pnpm build
pnpm preview
```

El deployment debe usar este directorio como Root Directory. Astro genera URLs con base `/invitaciones/noche-de-gala/`; Novi conserva ese prefijo al hacer proxy hacia el deployment independiente.

## Datos de demo

- Nombre, fecha, ubicación, textos y RSVP son ficticios o explícitamente genéricos.
- No hay fotografías, teléfonos, mapas, tokens, Supabase, analytics ni credenciales del proyecto histórico.
- El RSVP muestra una vista local del mensaje de WhatsApp sin envío. Una franja posterior ofrece elegir el diseño con `design=noche-de-gala` o volver al catálogo.
