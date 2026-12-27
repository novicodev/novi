#!/usr/bin/env node
/** node ver.mjs <slug> [--puerto 4173] [--celular]: abre el prototipo en el navegador, sin instalar nada. */
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import * as nodeModule from "node:module";
import { networkInterfaces } from "node:os";
import { extname, join, resolve, sep } from "node:path";
import { parseArgs } from "node:util";

const { values, positionals: [slug] } = parseArgs({ allowPositionals: true, options: { puerto: { type: "string", default: "4173" }, celular: { type: "boolean", default: false } } });
const visor = join(import.meta.dirname, "../visor"), prototype = resolve("prototipos", slug ?? "");
if (!slug || !existsSync(join(prototype, "scenes.ts"))) { console.error("Uso, desde la raíz de Novi: ver.mjs <slug de prototipos/>"); process.exit(1); }
if (!nodeModule.stripTypeScriptTypes) { console.error(`Necesita Node 22.13 o posterior. Tienes ${process.version}.`); process.exit(1); }

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".ts": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".avif": "image/avif", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json", ".mp3": "audio/mpeg" };
/** Only these folders are served, and nothing outside them. */
const ROOTS = [["/visor/", visor], ["/prototipo/", prototype], [`/invitation-releases/${slug}/v1/`, join(prototype, "assets")], ["/src/invitations/kit/", resolve("src/invitations/kit")], ["/invitation-releases/xv-muestras/v1/", resolve("public/invitation-releases/xv-muestras/v1")]];

function locate(path) {
  if (path === "/") return join(visor, "visor.html");
  const root = ROOTS.find(([prefix]) => path.startsWith(prefix));
  if (!root) return null;
  const file = resolve(root[1], path.slice(root[0].length));
  if (!file.startsWith(root[1] + sep)) return null;
  return [file, `${file}.ts`].find((candidate) => existsSync(candidate) && statSync(candidate).isFile()) ?? null;
}
const server = createServer((request, response) => {
  let path;
  try { path = decodeURIComponent(new URL(request.url, "http://local").pathname); } catch { path = ""; }
  const file = ["GET", "HEAD"].includes(request.method) ? locate(path) : null;
  if (!file) { response.writeHead(404).end("No existe"); return; }
  const type = extname(file);
  try {
    const text = type === ".ts" ? nodeModule.stripTypeScriptTypes(readFileSync(file, "utf8")) : type === ".html" ? readFileSync(file, "utf8").replaceAll("__slug__", slug) : null;
    response.writeHead(200, { "Content-Type": `${TYPES[type] ?? "application/octet-stream"}${text === null ? "" : "; charset=utf-8"}`, "Cache-Control": "no-store" });
    if (request.method === "HEAD") response.end(); else if (text === null) createReadStream(file).pipe(response); else response.end(text);
  } catch (error) {
    console.error(`${file}: ${error.message}`);
    response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" }).end(error.message);
  }
});
process.removeAllListeners("warning");
server.listen(Number(values.puerto), values.celular ? "0.0.0.0" : "127.0.0.1", () => {
  const { port } = server.address();
  console.log(`En este computador: http://localhost:${port}/`);
  if (values.celular) for (const { address, family, internal } of Object.values(networkInterfaces()).flat()) if (family === "IPv4" && !internal) console.log(`En el celular, con el mismo wifi: http://${address}:${port}/`);
  console.log("Casos: ?caso=normal, completo, minimo o largo. Ctrl+C para cerrar.");
});
