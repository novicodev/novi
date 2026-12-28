/**
 * What the code of a prototype may be and import. One rule for the two scripts that depend on it:
 * ver.mjs runs the prototype by it, and nueva-plantilla.mjs accepts nothing that ver.mjs could not run.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import * as nodeModule from "node:module";
import { dirname, join, relative, resolve, sep } from "node:path";

if (!nodeModule.stripTypeScriptTypes) { console.error(`Necesita Node 22.13 o posterior. Tienes ${process.version}.`); process.exit(1); }
process.removeAllListeners("warning");

/** Beside the code, but not part of the design: the brief, the images and the review pictures. */
export const isApart = (name) => ["direccion.md", "assets", "revision"].includes(name) || name.startsWith(".");
/** Types only: the browser runs the rest as written, so there is no JSX. */
export const toJavaScript = (source) => nodeModule.stripTypeScriptTypes(source);
/** A module is named by its file, with or without `.ts`. A folder is not a module, even with an `index.ts`. */
export const locateModule = (path) => [path, `${path}.ts`].find((file) => existsSync(file) && statSync(file).isFile()) ?? null;

const KIT = "@/invitations/kit/", IMPORT = /(?:^|;)\s*(?:import|export)\b(?:[^;"'`]*?\bfrom)?\s*["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']/gm;
const importsOf = (source) => [...source.matchAll(IMPORT)].map(([, still, dynamic]) => still ?? dynamic);

/** Why a `.ts` file of the prototype would not work, or null. A type that is only imported as a type never reaches the browser. */
export function problemOf(prototype, file) {
  const source = readFileSync(file, "utf8");
  let code;
  try { code = toJavaScript(source); } catch (error) { return `${file} no se puede abrir en el visor: ${error.message}`; }
  for (const path of new Set([...importsOf(source).filter((name) => name.startsWith(".")), ...importsOf(code)])) {
    const own = path.startsWith(".");
    if (!own && !path.startsWith(KIT)) return `${file} importa "${path}". Un prototipo solo importa sus propios archivos y ${KIT}…`;
    const target = own ? resolve(dirname(file), path) : resolve("src/invitations/kit", path.slice(KIT.length)), module = locateModule(target);
    if (own && isApart(relative(prototype, target).split(sep)[0])) return `${file} importa "${path}", que está fuera del código del prototipo.`;
    if (!module && locateModule(join(target, "index"))) return `${file} importa la carpeta "${path}". Nombra el archivo: "${path.replace(/\/$/, "")}/index".`;
    if (!module?.endsWith(".ts")) return `${file} importa "${path}", que no existe como archivo .ts.`;
  }
  return null;
}
