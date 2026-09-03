# Portal central de organizadores

Los clientes gestionan su lista desde el portal de Novi:

```text
https://<dominio-novi>/organizer
```

El portal pide el usuario visible (el slug de la invitación) y la contraseña
generada en **Administración → Accesos invitados**. Tras iniciar sesión, la
cuenta solo puede consultar y modificar la lista lógica de ese slug.

## Invitaciones Astro nuevas

Las invitaciones Astro no necesitan una página `/admin`, Supabase JS,
publishable key ni `ADMIN_SECRET`. Basta con enlazar el botón de organizador al
portal central de Novi:

```astro
<a href="https://<dominio-novi>/organizer">Gestionar invitados</a>
```

El panel central es quien se conecta a Supabase y RLS impide que un
organizador lea o modifique cualquier slug distinto al suyo.

## Invitaciones legacy

Los sitios ya desplegados conservan su panel actual y `guest-admin` mientras
sea necesario. No se les deben añadir las nuevas credenciales ni modificar su
integración hasta que se retire explícitamente el proyecto legacy.
