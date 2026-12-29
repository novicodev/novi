import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import vm from "node:vm";
import { gzipSync } from "node:zlib";

const buildRoot = join(process.cwd(), ".next");

function clientManifest(route) {
  const path = join(buildRoot, "server/app", route, "page_client-reference-manifest.js");
  if (!existsSync(path)) throw new Error(`Missing client-reference manifest: ${route}`);
  const context = { globalThis: {} };
  vm.runInNewContext(readFileSync(path, "utf8"), context);
  const manifest = context.globalThis.__RSC_MANIFEST?.[`/${route}/page`];
  if (!manifest) throw new Error(`Could not parse manifest: ${route}`);
  return manifest;
}
const clientModules = (route) => Object.keys(clientManifest(route).clientModules);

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

// Every sold invitation is served by `/[slug]`, and its guests download the client
// code of all the templates. Each design brings its scenes with `import()`, so this
// stays almost the same however many designs there are: 84 KB with eleven, most of it
// the Supabase client of the Novi confirmation. The scenes of one design add 14 or more.
const SHARED_LIMIT_KB = 95;
const { entryJSFiles } = clientManifest("[slug]");
const site = new Set(entryJSFiles["[project]/src/app/layout"]);
const sharedFiles = entryJSFiles["[project]/src/app/[slug]/page"].filter((path) => !site.has(path));
if (!sharedFiles.length) throw new Error("Could not find the client code of /[slug]");
const sharedKb = sharedFiles.reduce((sum, path) => sum + gzipSync(readFileSync(join(buildRoot, path))).length, 0) / 1024;
if (sharedKb > SHARED_LIMIT_KB) {
  throw new Error(`Every sold invitation downloads ${sharedKb.toFixed(1)} KB of client code of all the templates, over the limit of ${SHARED_LIMIT_KB} KB. A "use client" file is probably importing the scenes of a design at the top: bring them with import(), as in src/invitations/kit/scenes/LiveScenes.tsx.`);
}

console.log(JSON.stringify({
  route: "/[slug]",
  runtimeIslands: requiredIslands,
  previewLegacyModules: 0,
  publicLegacyModules: publicModules.filter((path) => path.includes("/invitations/legacy/")).length,
  implementationChunks: implementationFiles.map((path) => relative(buildRoot, path)),
  // Compressed JavaScript of `/[slug]` on top of what the whole site loads.
  sharedByEveryInvitationKb: Number(sharedKb.toFixed(1)),
  sharedLimitKb: SHARED_LIMIT_KB,
}, null, 2));
