# Assets genéricos y sintéticos

Generados con la herramienta integrada `imagegen` para #181, sin referencias
fotográficas del cliente y sin copiar el arte del proyecto Astro. Son una
interpretación visual nueva; no se afirma fidelidad píxel a píxel ni licencia
sobre los recursos originales. No representan a Isabella ni sus lugares reales.

- `public/invitation-releases/xv-romantico/v1/floral.webp`: arte de release,
  1100 × 1375, 215 KB; fallback de superficie rosa y texto legible.
- `tests/fixtures/runtime/media/portrait-a.webp`: retrato ficticio vestido rosa,
  1100 × 1375, 168 KB; solo QA, se carga por el flujo consentido local.
- `tests/fixtures/runtime/media/portrait-b.webp`: otro retrato ficticio vestido
  lavanda, 1100 × 1375, 175 KB; solo QA, identidad y asset distintos.

Se conservaron los originales de la herramienta en su carpeta generada. WebP se
obtiene por redimensionado/compresión con Sharp ya instalado, sin dependencias
nuevas. Fuentes: archivos locales versionados de Rosa v1, con sus licencias OFL
existentes; familias CSS locales `Romantico ...`, `font-display: swap`. Compartir
esos archivos inmutables no importa el código o composición de Rosa.

Prompts finales (herramienta integrada, sin CLI):

1. “Original fine art romantic floral stationery background, vertical 4:5. Dusty blush pink and ivory peonies and roses in opposite corners, translucent soft ivory tulle folds, subtle botanical leaves, warm luminous cream empty center occupying 65 percent for typography, delicate realistic watercolor paper texture, pale pink lavender harmonious tones, exquisite detailed petals but restrained contrast, no words, no lettering, no frames. Reusable generic digital XV invitation art; not for any real person.”
2. “Photorealistic editorial portrait of a fictional young woman aged 18 in a modest blush pink formal ball gown, standing in a sunlit garden, natural expression, long dark curly hair, waist-up to mid skirt, vertical 4:5, soft natural light, photographic realistic texture, warm ivory background, centered face in upper third with space around head, no text. Synthetic QA image for a reusable celebration invitation, not a real client.”
3. “Photorealistic editorial portrait of a fictional young woman aged 18 with shoulder-length auburn hair wearing a modest lavender formal dress, at an ivy courtyard with soft late afternoon light, vertical 4:5, waist-up to mid skirt, serene natural expression, centered face in upper third, realistic photographic texture, no words. Synthetic QA image for another reusable celebration invitation, not a real client.”

La referencia Astro se sirvió desde su `dist` original en loopback. Sus capturas
se mantienen privadas fuera del repositorio; no se añaden recursos privados a la
release. Las capturas revisables del PR muestran solo contenido sintético.
