import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import zlib from "node:zlib";
const root = process.argv[2] + "/.next", x = { globalThis: {} }; vm.runInNewContext(fs.readFileSync(root + "/server/app/[slug]/page_client-reference-manifest.js", "utf8"), x);
const m = x.globalThis.__RSC_MANIFEST["/[slug]/page"], mods = Object.entries(m.clientModules);
console.log("# claves", Object.keys(m).join(","), "módulos", mods.length); console.log("# ejemplo", JSON.stringify(mods.find(([k]) => k.includes("dalia-coral")))); console.log("# css", JSON.stringify(m.entryCSSFiles).slice(0, 900)); console.log("# js", JSON.stringify(m.entryJSFiles).slice(0, 900));
const sizes = (l) => l.reduce(([a, b], f) => { const t = fs.readFileSync(root + "/" + f.replace(/^\/?_next\//, "").split("?")[0]); return [a + t.length, b + zlib.gzipSync(t).length]; }, [0, 0]).map((n) => (n / 1024).toFixed(1)).join(" KB / gzip ");
const by = {}; for (const [k, v] of mods) { const t = k.match(/templates\/([a-z-]+)\/v1/)?.[1]; if (t && k.includes("/invitations/templates/") ) (by[t] ??= new Set(), v.chunks.forEach((c) => by[t].add(c))); }
for (const [t, c] of Object.entries(by)) console.log("# grupo", t, c.size, sizes([...c]));
console.log("# grupo TODO", sizes([...new Set(mods.flatMap(([, v]) => v.chunks))]));
