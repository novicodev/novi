import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import sharp from "sharp";
import { it } from "vitest";
import { lightPhoto } from "./lightPhoto";
it("mide", async () => {
  mkdirSync("salida", { recursive: true });
  for (const name of ["vertical", "horizontal"]) {
    const bytes = readFileSync(`medir/${name}.jpg`), start = performance.now();
    const out = Buffer.from(await (await lightPhoto(new Blob([new Uint8Array(bytes)]), "hero")).arrayBuffer());
    const ms = Math.round(performance.now() - start), m = await sharp(out).metadata();
    console.log(`MEDIDA ${name}: ${Math.round(bytes.length / 1024)} KB -> ${Math.round(out.length / 1024)} KB ${m.width}x${m.height} en ${ms} ms`);
    writeFileSync(`salida/${name}.webp`, out);
  }
}, 60000);
