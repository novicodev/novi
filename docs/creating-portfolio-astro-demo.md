# Crear una demo Astro para el portfolio

Esta guía describe cómo convertir una invitación histórica en una demo comercial de Novi sin modificar el proyecto original, exponer datos del cliente ni acoplar el catálogo a Astro.

## Resultado esperado

Cada incorporación mantiene tres artefactos separados:

```text
proyecto original de cliente (intacto)
  -> copia saneada e independiente (demo)
  -> nueva instancia independiente por cada venta
```

La demo se despliega como un proyecto Astro independiente. Novi sirve la página de familia en `/invitaciones/<slug>` y monta la demo mediante un rewrite privado en `/invitaciones/<slug>/demo`.

## 1. Elegir la fuente

Antes de copiar un proyecto:

- confirmar el repositorio y la identidad del proyecto; una carpeta local o un `dist/` no prueban que sea la fuente correcta;
- comprobar que aporta una dirección visual distinta al catálogo actual;
- inventariar páginas, assets, fuentes, audio, formularios, llamadas de red, variables de entorno, analytics y rutas administrativas;
- determinar si es estático. Una cuenta regresiva o animación en cliente no implica SSR; APIs, endpoints Astro o lógica de servidor sí requieren una revisión adicional;
- registrar como `Por reemplazar` cualquier fotografía, audio o material cuya autorización no esté confirmada.

No se trabaja dentro del proyecto original. Se crea una copia con identidad propia para la demo y se conserva el original sin cambios.

## 2. Sanear antes de publicar

Para las demos P0, copiar los datos fijos de [alma-xv-v1](./portfolio/fixtures/alma-xv-v1.json) a cada proyecto independiente y completar la [checklist de saneamiento](./portfolio/demo-sanitization-checklist.md). El JSON es la autoridad de autoría; no se importa ni se consume desde un paquete compartido. Cada copia puede adaptar su narrativa visual, pero conserva los hechos del fixture. La inspección visual de assets y la revisión de Network son obligatorias además de las búsquedas de texto.

Reemplazar o eliminar:

- nombres, fotografías, fecha, ubicación, textos y datos familiares reales;
- teléfonos, enlaces `wa.me`, destinos reales de RSVP, mapas y direcciones privadas;
- invitados, tokens, parámetros de acceso y rutas de administración;
- proyectos o claves de Supabase, endpoints privados y variables de entorno heredadas;
- analytics, píxeles, IDs de seguimiento y metadatos específicos del cliente;
- secretos, credenciales y archivos locales como `.env*`;
- canonical, Open Graph, JSON-LD y textos alternativos que todavía identifiquen al cliente.

Los datos ficticios deben ser coherentes y evidentes como contenido de muestra. No se reutilizan datos de otra invitación real para completar vacíos.

Conservar el momento de confirmación por WhatsApp en la secuencia de la invitación. En una demo sin contacto autorizado, mostrar una vista local del mensaje ficticio que no recoja ni envíe datos. Colocar «Elegir este diseño» y «Volver» después del cierre de la invitación, como navegación comercial separada. Para portadas con retrato personal, crear una imagen de reemplazo de persona ficticia que mantenga encuadre, luz y peso visual; conservar arte ilustrativo o fondos de origen solo cuando su licencia y contenido lo permitan.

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
  base: "/invitaciones/<slug>/demo",
  output: "static",
  trailingSlash: "never",
});
```

Además:

- usar rutas generadas con el `base` de Astro para assets y navegación interna;
- evitar assets absolutos como `/_astro/...` o `/foto.jpg` que escapen del prefijo;
- definir canonical como `https://novi.com.co/invitaciones/<slug>/demo`, nunca con el dominio del deployment;
- ofrecer un enlace explícito de vuelta a `/invitaciones/<slug>`;
- hacer que el CTA comercial vuelva a `/request?design=<slug>`;
- comprobar que no exista un service worker heredado cuyo scope interfiera con Novi;
- conservar caché inmutable solo para assets con hash; el HTML no debe quedar cacheado indefinidamente.

La demo histórica en `demos/noche-de-gala/` precede a este contrato y no está montada en el catálogo P0.

## 4. Registrar el diseño sin acoplar el catálogo

Agregar la identidad comercial a `src/lib/portfolio/catalog.ts`. El registro contiene únicamente lo que el portfolio necesita para vender:

- slug y nombre comercial;
- tipo de evento y atributos visuales;
- descripción, thumbnail y texto alternativo;
- URL pública y disponibilidad.

No agregar repositorio, framework, proyecto Vercel, origin, variables de entorno ni IDs operacionales al catálogo. `familyRoute` y `demoRoute` conservan rutas públicas separadas.

Crear el thumbnail en `public/portfolio/` sin usar fotografías personales. Mantener `readiness: "preparing"` hasta que la demo desplegada y el rewrite hayan pasado QA.

## 5. Conectar el deployment independiente

1. Crear un proyecto privado de deployment cuya Root Directory sea la demo saneada.
2. Configurar su build como `pnpm build` y su salida como `dist`.
3. Verificar directamente que el deployment sirve `/invitaciones/<slug>/demo` y sus assets bajo `/invitaciones/<slug>/demo/_astro/`.
4. Añadir una variable privada en Novi: `NOVI_DEMO_<SLUG_EN_MAYÚSCULAS_CON_GUIONES_BAJOS>_ORIGIN=https://demo.example`.
5. Confirmar que el slug aprobado ya está en `src/lib/portfolio/catalog.ts`; el routing genera rewrites y cabeceras para esos seis slugs solamente.

El origin es configuración operacional y no forma parte del modelo público del portfolio. Se acepta solo el origin puro, opcionalmente con `/` final. Se rechazan credenciales, path, query y fragmento; HTTP solo es válido para `localhost` o `127.0.0.1` en desarrollo. Sin origin válido, `/demo` responde 404.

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
NOVI_DEMO_JARDIN_ENCANTADO_ORIGIN=http://127.0.0.1:4321 pnpm dev
```

Verificar como mínimo:

- `/invitaciones` muestra la card correcta en móvil y escritorio;
- `/invitaciones/<slug>` sirve la página Next y `/invitaciones/<slug>/demo` conserva la URL de Novi;
- HTML, fuentes, imágenes, audio y `/demo/_astro` responden sin 404;
- enlaces internos y recarga funcionan; la URL pública canónica no termina en `/`;
- la demo vuelve a `/invitaciones/<slug>`;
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

### Volver a publicar una demo

Cuatro demos no se despliegan solas, ni con un PR ni al fusionar a `main`. Su `vercel.json` tiene `git.deploymentEnabled: false`:

| Carpeta | Proyecto en Vercel |
| --- | --- |
| `demos/jardin-encantado` | `novi-jardin-encantado` |
| `demos/vino-editorial` | `novi-demo-vino-editorial` |
| `demos/rosa-ceremonial` | `novi-demo-rosa-ceremonial` |
| `demos/cielo-floral` | `novi-demo-cielo-floral` |

La versión publicada sigue en línea hasta que alguien publique otra. Para llevar un cambio a producción:

1. Fusionar el cambio a `main`.
2. En Vercel, abrir el proyecto de la demo y entrar a **Deployments**.
3. Elegir **Create Deployment**, escribir `main` y confirmar.
4. Esperar el estado `Ready` y abrir `https://invitanovi.com/invitaciones/<slug>/demo`.

`scripts/vercel-demo-ignore.sh` sigue activo: si la carpeta de la demo no cambió desde su último despliegue, Vercel cancela el nuevo. Para publicar de todos modos, usar **Redeploy** y desmarcar **Use project's Ignore Build Step**.

Para una nueva venta, copiar la demo a otra instancia y aplicar el contenido aprobado del cliente. No editar la demo pública ni convertir el proyecto histórico en la entrega nueva.
