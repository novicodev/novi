# Luz de Gracia — fondo ilustrado del hero

Sustitución del marco lineal del hero por una acuarela arquitectónica sintética:
arco marfil, oro antiguo, trigo y olivo en los bordes, con centro despejado para
el nombre y los datos. No representa una capilla real ni incorpora texto o PII.
La ilustración de cáliz de la ceremonia y el resto del diseño se conservan.

## Integración

- `hero-arco-acuarela-v1.webp`: 1024 × 1536, 223406 bytes, calidad WebP 86.
  Generada con image_gen para issue 314; original PNG conservado fuera del repo.
- Propiedad de la release: manifest.artwork.source; sin nuevo setting editable,
  capability ni cambio de schema del documento.
- Next Image con fill, sizes hasta 920px y preload. Recorte center/top.
- Nombre, fecha y navegación siguen como HTML. Halo elíptico marfil localizado
  y sombra suave del nombre; no hay overlay oscuro sobre toda la portada.
- Se conserva el fondo CSS de papel si falla la imagen; facts y enlaces permanecen.
- La miniatura del catálogo se vuelve a capturar del hero renderizado.

## Verificación

- 320/390/768/1440px: imagen cargada, sin overflow. Inspección de recortes móvil
  y escritorio. Nombre largo de la fixture contenido dentro del hero en los cuatro
  anchos (font sizes 39.2/42.12/72.96/96px).
- Imagen bloqueada en navegador: el nombre permanece visible.
- `pnpm test src/invitations/templates/luz-de-gracia src/app/invitaciones/luz-de-gracia/demo/page.test.tsx --maxWorkers=2`: 17 pass.
- `pnpm typecheck`: pass.
- `pnpm lint`: 0 errores / 13 warnings existentes.
- `pnpm build`: pass. Demo servida en modo producción local en puerto 3140.

[Hero anterior](hero-390.png) · [Nuevo hero, 390](header-background-390.png) ·
[Nuevo hero, 1440](header-background-1440.png) · [Nombre largo, 320](header-long-name-320.png)

Solo cambios locales sobre el worktree 314; no se modifica producción.
