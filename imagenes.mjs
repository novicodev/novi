import { existsSync, readFileSync, readdirSync } from "node:fs";
const [, , dir, list] = process.argv;
console.log(readdirSync(dir).filter((f) => f.endsWith(".jpg")).length, "imágenes");
for (const name of list.split(",").filter(Boolean)) { const file = `${dir}/${name}.jpg`; if (!existsSync(file)) { console.log("falta", name); continue; } const text = readFileSync(file).toString("base64"); for (let i = 0; i < text.length; i += 8000) console.log(`IMG ${name} ${text.slice(i, i + 8000)}`); }
