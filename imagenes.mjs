import { readdirSync, statSync, existsSync } from "node:fs"; import { createRequire } from "node:module";
const sharp = createRequire(process.cwd() + "/package.json")("sharp");
const walk = (d) => readdirSync(d).flatMap((n) => { const f = `${d}/${n}`; return statSync(f).isDirectory() ? walk(f) : f.endsWith(".png") ? [f] : []; });
for (const dir of process.argv.slice(2)) if (existsSync(dir)) for (const f of walk(dir)) {
  if (dir === "test-results" && !/production-onboarding|failed|fallo/.test(f)) continue;
  const s = (await sharp(f).resize({ width: 1300, withoutEnlargement: true }).webp({ quality: 72 }).toBuffer()).toString("base64"), n = f.replace(/\W+/g, "-").slice(-90);
  for (let i = 0; i < s.length; i += 8000) console.log(`IMG ${n} ${s.slice(i, i + 8000)}`); }
