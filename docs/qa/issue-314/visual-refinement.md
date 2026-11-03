# Luz de Gracia — refinamiento visual

## Dirección

Papelería de Primera Comunión en marfil, olivo y oro antiguo. Sensación de luz,
recogimiento y celebración familiar, sin añadir historias personales o lugares.
El nombre permanece como foco de la portada. El segundo momento dominante es
la ilustración eucarística; el mensaje familiar y los datos prácticos descansan
sobre papel claro, con un cierre de olivo profundo.

Secuencia: arco y nombre → mensaje íntimo → fecha tipográfica → acuarela y
ceremonia → recepción opcional → detalle familiar → confirmación → firma.
Se conservan los facts sintéticos, los gates de capacidades y el estado comercial
`preparing` del issue 314. No se cambia onboarding ni publicación.

## Cambios

- Paleta: papel #F8F5ED, superficie #FFFCF5, arena #E5DCCB, oro #B79A60,
  olivo #30382D, salvia #A6AA94. El texto secundario usa #6B604E, el oro textual
  #79623F y el token antes ausente taupeStrong #5F5546.
- Portada: dos líneas de arco con más presencia, trigo y olivo asimétricos en la
  base. Se sincroniza el SVG estático con el componente vectorial.
- Ceremonia: nueva acuarela sintética con cáliz, hostia, trigo y olivo; sustitución
  del icono lineal. Imagen WebP de 235720 bytes, dimensiones intrínsecas y carga
  diferida con Next Image. Fundido CSS en bordes para integrar el papel.
- Retirados los separadores de trigo repetidos de bienvenida y recepción.
- Textos secundarios de la invitación de al menos 11.2px; fechas y datos clave
  llegan a 12px. Menor espaciado entre letras. Sin overflow horizontal a 320,
  390, 768 y 1440px.
- Miniatura WebP del catálogo capturada del hero real, sin diseño paralelo.

Procedencia y uso del arte: `public/invitation-releases/luz-de-gracia/v1/ASSETS.md`.

## Comprobaciones

- Contraste calculado sobre colores sólidos: taupe/arena 4.53:1,
  taupeStrong/arena 5.37:1, oro textual/papel 5.31:1, papel/olivo 11.15:1.
  El oro claro queda como decoración; estos cálculos no certifican por sí solos
  todos los estados o mezclas de la página.
- Capturas en 320/390/768/1440 con reduced-motion; inspección de portada,
  ceremonia y secuencia móvil. Imagen decodificada y countdown activo.
- La prueba anterior de ausencia de fotografías se mantiene como ausencia de
  media de cliente: se permite una sola imagen decorativa propia de la release.
- `pnpm test --maxWorkers=2`: 196 archivos / 1540 pruebas pass.
- `pnpm lint`: 0 errores / 13 warnings existentes.
- `pnpm typecheck`: pass.
- `pnpm build`: pass. Servidor de producción local en puerto 3140.
- Navegación por Tab: foco visible en el acceso a la invitación; Enter llega a
  bienvenida. Reveal verificado con movimiento normal. Sin errores JS de página.
- Se bloqueó la ilustración en una sesión de prueba: los hechos de ceremonia
  permanecieron visibles.

## Capturas

[Antes, 390](before-390.png) · [Después, 390](after-390.png) ·
[Portada, 390](hero-390.png) · [Ceremonia, 1440](ceremony-1440.png)

Solo trabajo local. No se han publicado proyectos, aplicado migraciones,
hecho commit ni creado PR en este refinamiento.
