import { readdirSync, statSync } from "node:fs"; import { createRequire } from "node:module";
const sharp = createRequire(process.cwd() + "/package.json")("sharp");
const walk = (d) => readdirSync(d).flatMap((n) => { const f = `${d}/${n}`; return statSync(f).isDirectory() ? walk(f) : f.endsWith(".png") ? [f] : []; });
for (const dir of process.argv.slice(2)) for (const f of walk(dir)) { if (dir.startsWith("docs") && !/catalog-(390|1440)/.test(f)) continue; if (dir === "test-results" && !/vitral|music|novi/i.test(f)) continue;
  const s = (await sharp(f).resize({ width: 900, withoutEnlargement: true }).jpeg({ quality: 60 }).toBuffer()).toString("base64"), n = f.replace(/\W+/g, "-").slice(-90); for (let i = 0; i < s.length; i += 8000) console.log(`IMG ${n} ${s.slice(i, i + 8000)}`); }
