# Crear una demo Astro para el portfolio

Esta guía describe cómo convertir una invitación histórica en una demo comercial de Novi sin modificar el proyecto original, exponer datos del cliente ni acoplar el catálogo a Astro.

## Resultado esperado

Cada incorporación mantiene tres artefactos separados:

```text
proyecto original de cliente (intacto)
  -> copia saneada e independiente (demo)
  -> nueva instancia independiente por cada venta
```

La demo se despliega como un proyecto Astro independiente. Novi solo publica su identidad comercial en el catálogo y conserva la URL `/invitaciones/<slug>` mediante un rewrite privado hacia el origin de la demo.

## 1. Elegir la fuente

Antes de copiar un proyecto:

- confirmar el repositorio y la identidad del proyecto; una carpeta local o un `dist/` no prueban que sea la fuente correcta;
- comprobar que aporta una dirección visual distinta al catálogo actual;
- inventariar páginas, assets, fuentes, audio, formularios, llamadas de red, variables de entorno, analytics y rutas administrativas;
- determinar si es estático. Una cuenta regresiva o animación en cliente no implica SSR; APIs, endpoints Astro o lógica de servidor sí requieren una revisión adicional;
- registrar como `Por reemplazar` cualquier fotografía, audio o material cuya autorización no esté confirmada.

No se trabaja dentro del proyecto original. Se crea una copia con identidad propia para la demo y se conserva el original sin cambios.

## 2. Sanear antes de publicar

Reemplazar o eliminar:

- nombres, fotografías, fecha, ubicación, textos y datos familiares reales;
- teléfonos, enlaces `wa.me`, RSVP, mapas y direcciones privadas;
- invitados, tokens, parámetros de acceso y rutas de administración;
- proyectos o claves de Supabase, endpoints privados y variables de entorno heredadas;
- analytics, píxeles, IDs de seguimiento y metadatos específicos del cliente;
- secretos, credenciales y archivos locales como `.env*`;
- canonical, Open Graph, JSON-LD y textos alternativos que todavía identifiquen al cliente.

Los datos ficticios deben ser coherentes y evidentes como contenido de muestra. No se reutilizan datos de otra invitación real para completar vacíos.

Búsqueda mínima, ajustando los términos al proyecto de origen:

```bash
rg -n -i 'wa\.me|whatsapp|tel:|supabase|analytics|pixel|token|secret|api[_-]?key' . \
  --glob '!node_modules/**' --glob '!dist/**' --glob '!pnpm-lock.yaml'
rg -n -i '<nombre-origen>|<telefono-origen>|<dominio-origen>' . \
  --glob '!node_modules/**' --glob '!dist/**'
find public src -type f | sort
```

La búsqueda textual no valida imágenes, video, audio ni texto incrustado. Es obligatorio inspeccionar visualmente todos los assets conservados.

## 3. Adaptar Astro a la URL de Novi

Usar un slug comercial estable en kebab-case. La configuración base es:

```js
// astro.config.mjs
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://novi.com.co",
  base: "/invitaciones/<slug>",
  output: "static",
  trailingSlash: "always",
});
```

Además:

- usar rutas generadas con el `base` de Astro para assets y navegación interna;
- evitar assets absolutos como `/_astro/...` o `/foto.jpg` que escapen del prefijo;
- definir canonical como `https://novi.com.co/invitaciones/<slug>/`, nunca con el dominio del deployment;
- hacer que el CTA comercial vuelva a `/request?design=<slug>`;
- comprobar que no exista un service worker heredado cuyo scope interfiera con Novi;
- conservar caché inmutable solo para assets con hash; el HTML no debe quedar cacheado indefinidamente.

El proyecto de ejemplo funcional está en `demos/noche-de-gala/`.

## 4. Registrar el diseño sin acoplar el catálogo

Agregar la identidad comercial a `src/lib/portfolio/catalog.ts`. El registro contiene únicamente lo que el portfolio necesita para vender:

- slug y nombre comercial;
- tipo de evento y atributos visuales;
- descripción, thumbnail y texto alternativo;
- URL pública y disponibilidad.

No agregar repositorio, framework, proyecto Vercel, origin, variables de entorno ni IDs operacionales al catálogo. `demoUrl` debe seguir siendo `/invitaciones/<slug>`, aunque el renderer cambie después.

Crear el thumbnail en `public/portfolio/` sin usar fotografías personales. Mantener `available: false` hasta que la demo desplegada y el rewrite hayan pasado QA.

## 5. Conectar el deployment independiente

1. Crear un proyecto privado de deployment cuya Root Directory sea la demo saneada.
2. Configurar su build como `pnpm build` y su salida como `dist`.
3. Verificar directamente que el deployment sirve `/invitaciones/<slug>/` y sus assets bajo `/invitaciones/<slug>/_astro/`.
4. Añadir una variable privada en Novi con el origin HTTPS, por ejemplo `NOVI_<DESIGN>_DEMO_ORIGIN=https://demo.example`.
5. Incorporar el mapeo slug -> variable en `src/lib/portfolio/demo-routing.ts` y sus pruebas.
6. Añadir en `next.config.ts` la cabecera inmutable para `/invitaciones/<slug>/_astro/:path*`.

El origin es configuración operacional y no forma parte del modelo público del portfolio. Debe rechazarse si incluye credenciales, query o fragmento; HTTP solo es válido para localhost en desarrollo.

## 6. Validar localmente

Instalar y construir la demo de manera independiente:

```bash
cd demos/<slug>
pnpm install --ignore-workspace
pnpm build
pnpm preview --host 127.0.0.1 --port 4321
```

Levantar Novi apuntando al origin local con la variable correspondiente:

```bash
NOVI_<DESIGN>_DEMO_ORIGIN=http://127.0.0.1:4321 pnpm dev
```

Verificar como mínimo:

- `/invitaciones` muestra la card correcta en móvil y escritorio;
- `/invitaciones/<slug>` conserva la URL de Novi y no redirige al origin;
- HTML, fuentes, imágenes, audio y `/_astro` responden sin 404;
- enlaces internos, recarga y trailing slash funcionan;
- canonical apunta a Novi;
- el CTA llega a `/request?design=<slug>` y el formulario conserva el diseño;
- no aparecen datos personales ni requests a servicios heredados en la interfaz o en Network;
- navegación por teclado, foco visible, contraste y reducción de movimiento siguen funcionando.

Ejecutar después las verificaciones del repositorio:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
git diff --check
```

## 7. Publicar y cerrar

Una demo está lista solo cuando:

- el build Astro y el deployment independiente están verificados;
- la revisión visual móvil y escritorio está aprobada;
- el barrido de privacidad y secretos no tiene hallazgos abiertos;
- el rewrite funciona en un preview de Novi, incluidos los assets;
- el CTA conserva el slug en el funnel existente;
- `available` puede cambiarse a `true` con evidencia;
- el proyecto original permanece intacto.

Para una nueva venta, copiar la demo a otra instancia y aplicar el contenido aprobado del cliente. No editar la demo pública ni convertir el proyecto histórico en la entrega nueva.
