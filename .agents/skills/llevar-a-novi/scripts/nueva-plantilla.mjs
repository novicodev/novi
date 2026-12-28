#!/usr/bin/env node
/**
 * node nueva-plantilla.mjs <slug> --nombre "Vitral" --variante vidriera
 * Convierte prototipos/<slug>/ en la plantilla <slug>@1 de Novi: copia el diseño con sus carpetas, sin cambiarlo,
 * escribe los archivos que son iguales en toda plantilla de XV y la registra. No toca otras plantillas.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, relative, sep } from "node:path";
import { parseArgs } from "node:util";

const { values, positionals: [slug] } = parseArgs({ allowPositionals: true, options: { nombre: { type: "string" }, variante: { type: "string" } } });
const fail = (message) => { console.error(`${message}\nNo se cambió nada.`); process.exit(1); };
const word = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
if (!word.test(slug ?? "") || !values.nombre || !word.test(values.variante ?? "")) fail('Uso: nueva-plantilla.mjs <slug> --nombre "Nombre" --variante palabra-en-minusculas');
if (/["\\`$<>]/.test(values.nombre)) fail("El nombre no puede llevar comillas ni símbolos.");
const prototype = join("prototipos", slug), template = join("src/invitations/templates", slug, "v1"), assets = join("public/invitation-releases", slug, "v1"), review = join("src/app/dev", slug, "page.tsx");
const plantilla = join(import.meta.dirname, "../plantilla"), written = readdirSync(plantilla).map((file) => file.replace(/\.tpl$/, ""));
for (const file of ["copy.ts", "scenes.ts", "Invitation.module.css"]) if (!existsSync(join(prototype, file))) fail(`Falta ${join(prototype, file)}.`);
for (const path of [template, assets, review]) if (existsSync(path)) fail(`${path} ya existe.`);
/** Everything of the design goes along: its code and styles in any folder. The brief, the images and the review pictures are not part of it. */
const NOT_DESIGN = new Set(["direccion.md", "assets", "revision"]);
const design = readdirSync(prototype).filter((name) => !NOT_DESIGN.has(name) && !name.startsWith("."))
  .flatMap((name) => statSync(join(prototype, name)).isDirectory() ? readdirSync(join(prototype, name), { recursive: true }).map((file) => join(name, file)) : [name])
  .filter((file) => !statSync(join(prototype, file)).isDirectory());
for (const file of design) {
  if (![".ts", ".tsx", ".css"].includes(extname(file))) fail(`No sé qué hacer con ${join(prototype, file)}. Si es una imagen o una fuente, va en assets/; si no hace parte del diseño, sácalo.`);
  if (written.includes(file)) fail(`${join(prototype, file)} se llama igual que un archivo de toda plantilla. Cámbiale el nombre.`);
  for (const [, path] of readFileSync(join(prototype, file), "utf8").matchAll(/(?:from|import)\s*\(?\s*["'](\.[^"']+)["']/g)) {
    const target = relative(prototype, join(dirname(join(prototype, file)), path));
    if (target.split(sep)[0] === ".." || !["", ".ts", ".tsx", `${sep}index.ts`].some((end) => design.includes(target + end))) fail(`${join(prototype, file)} importa "${path}", que no está en el diseño.`);
  }
}

const pascal = slug.split("-").map((part) => part[0].toUpperCase() + part.slice(1)).join(""), camel = pascal[0].toLowerCase() + pascal.slice(1);
const css = readFileSync(join(prototype, "Invitation.module.css"), "utf8");
const color = (name) => css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})\\b`))?.[1] ?? fail(`Invitation.module.css debe definir --${name} con un color #rrggbb.`);
const photo = existsSync(join(prototype, "assets/foto.webp"));
const tokens = {
  __slug__: slug, __camel__: camel, __Pascal__: pascal, __Nombre__: values.nombre, __variante__: values.variante, __Variante__: values.variante[0].toUpperCase() + values.variante.slice(1).replaceAll("-", " "),
  __paper__: color("paper"), __ink__: color("ink"), __accent__: color("accent"),
  __photo__: photo ? `caso === "minimo" ? data : { ...data, assets: [{ role: "hero", src: "/invitation-releases/${slug}/v1/foto.webp", alt: "Quinceañera ficticia" }] }` : "data",
};
const fill = (text) => Object.entries(tokens).reduce((result, [token, value]) => result.replaceAll(token, value), text);

/** Adds one line after the last one that looks like it. Every place is checked before anything is written. */
const edits = [
  ["src/invitations/templates/registry.ts", [[/^import \{ \w+V1 \} from "\.\/[\w-]+\/v1\/definition";$/gm, `import { ${camel}V1 } from "./${slug}/v1/definition";`], [/^ {2}\w+V1,$/gm, `  ${camel}V1,`]]],
  ["src/invitations/templates/builders.ts", [[/^import \{ \w+V1Build \} from "\.\/[\w-]+\/v1\/build";$/gm, `import { ${camel}V1Build } from "./${slug}/v1/build";`], [/^ {2}"[\w-]+@1": \w+V1Build,$/gm, `  "${slug}@1": ${camel}V1Build,`]]],
  ["src/invitations/templates/registry.test.tsx", [[/^import \{ \w+FixtureInput \} from "\.\/[\w-]+\/v1\/fixtures";$/gm, `import { ${camel}FixtureInput } from "./${slug}/v1/fixtures";`], [/^ {2}"[\w-]+@1": \w+FixtureInput,$/gm, `  "${slug}@1": ${camel}FixtureInput,`]]],
].map(([file, lines]) => {
  let text = readFileSync(file, "utf8");
  if (text.includes(`"./${slug}/v1/`)) fail(`${slug} ya está en ${file}.`);
  for (const [pattern, line] of lines) {
    const last = [...text.matchAll(pattern)].at(-1) ?? fail(`${file} cambió de forma. Mira docs/invitation-architecture.md y registra la plantilla a mano.`);
    const end = last.index + last[0].length;
    text = `${text.slice(0, end)}\n${line}${text.slice(end)}`;
  }
  return [file, text];
});
const filter = "src/lib/onboarding/filter.ts", list = /(ORGANIZED_TRANSPORT_DESIGN_IDS: readonly string\[\] = \[[^\]]*)\]/, source = readFileSync(filter, "utf8");
if (!list.test(source)) fail(`${filter} cambió de forma: agrega ${slug} a los diseños con transporte a mano.`);
edits.push([filter, source.replace(list, `$1, "${slug}"]`)]);

mkdirSync(template, { recursive: true });
mkdirSync(dirname(review), { recursive: true });
for (const file of design) cpSync(join(prototype, file), join(template, file));
if (existsSync(join(prototype, "assets"))) cpSync(join(prototype, "assets"), assets, { recursive: true });
for (const file of readdirSync(plantilla)) writeFileSync(file === "page.tsx.tpl" ? review : join(template, file.replace(/\.tpl$/, "")), fill(readFileSync(join(plantilla, file), "utf8")));
for (const [file, text] of edits) writeFileSync(file, text);
console.log(`Listo: ${slug}@1 en ${template}, con ${design.length} archivos del diseño\nRevisión: pnpm dev y http://localhost:3000/dev/${slug}\nAún no se vende: catálogo, demo pública y producción simplificada van en otro PR.`);
