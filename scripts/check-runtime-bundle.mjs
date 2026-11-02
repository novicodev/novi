import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import vm from "node:vm";

const buildRoot = join(process.cwd(), ".next");

function clientModules(route) {
  const path = join(buildRoot, "server/app", route, "page_client-reference-manifest.js");
  if (!existsSync(path)) throw new Error(`Missing client-reference manifest: ${route}`);
  const context = { globalThis: {} };
  vm.runInNewContext(readFileSync(path, "utf8"), context);
  const manifest = context.globalThis.__RSC_MANIFEST?.[`/${route}/page`];
  if (!manifest) throw new Error(`Could not parse manifest: ${route}`);
  return Object.keys(manifest.clientModules);
}

// /i/[slug] is a redirect, not the invitation renderer. The public canonical
// route intentionally serves both persisted pipelines; it may reference legacy.
const publicModules = clientModules("[slug]");
const previewModules = clientModules("(admin)/admin/projects/[id]/runtime-preview");
const requiredIslands = [
  "/invitations/kit/primitives/Countdown.tsx",
  "/invitations/kit/primitives/Gallery.tsx",
  "/invitations/kit/primitives/Music.tsx",
  "/invitations/templates/rosa-ceremonial/v1/components/Countdown.tsx",
  "/invitations/templates/luz-de-gracia/v1/components/Countdown.tsx",
  "/invitations/templates/xv-romantico/v1/components/Countdown.tsx",
];
for (const island of requiredIslands) {
  for (const [route, modules] of [["public", publicModules], ["preview", previewModules]]) {
    if (!modules.some((path) => path.endsWith(island))) {
      throw new Error(`Missing ${route} runtime island: ${island}`);
    }
  }
}
// Inspect the runtime-only graph, not shared vendor chunks in the mixed route.
const legacyPreviewModules = previewModules.filter((path) => path.includes("/invitations/legacy/"));
if (legacyPreviewModules.length) throw new Error(`Runtime preview imports legacy: ${legacyPreviewModules.join(", ")}`);

function filesUnder(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });
}
const implementationFiles = filesUnder(join(buildRoot, "server")).filter((path) =>
  path.endsWith(".js") && readFileSync(path, "utf8").includes("data-runtime-release"),
);
if (!implementationFiles.length) throw new Error("Shared implementation was not emitted in a server chunk");

console.log(JSON.stringify({
  route: "/[slug]",
  runtimeIslands: requiredIslands,
  previewLegacyModules: 0,
  publicLegacyModules: publicModules.filter((path) => path.includes("/invitations/legacy/")).length,
  implementationChunks: implementationFiles.map((path) => relative(buildRoot, path)),
  // A manifest check does not measure per-request network loading or byte cost.
}, null, 2));
