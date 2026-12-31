#!/usr/bin/env node
/** node empezar.mjs <slug> "<Nombre>": crea prototipos/<slug>/ con los datos, el motor y la ficha de dirección. */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [slug, name = slug] = process.argv.slice(2);
if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(slug ?? "")) { console.error('Uso: empezar.mjs <slug-en-minusculas> "<Nombre>"'); process.exit(1); }
const target = join("prototipos", slug), base = join(import.meta.dirname, "../base");
if (!existsSync("src/invitations/templates")) { console.error("Ejecútalo desde la raíz del repositorio de Novi."); process.exit(1); }
if (existsSync(target)) { console.error(`${target} ya existe. No se cambió nada.`); process.exit(1); }
mkdirSync(join(target, "assets/fonts"), { recursive: true });
cpSync(base, target, { recursive: true });
for (const file of readdirSync(base)) writeFileSync(join(target, file), readFileSync(join(target, file), "utf8").replaceAll("__slug__", slug).replaceAll("__nombre__", name));
console.log(`Listo: ${target}\nEmpieza por ${target}/direccion.md. Para verlo: node .agents/skills/crear-invitacion/scripts/ver.mjs ${slug}`);
