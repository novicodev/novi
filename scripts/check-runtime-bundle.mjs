import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import vm from "node:vm";

const buildRoot = join(process.cwd(), ".next");
const manifestPath = join(
  buildRoot,
  "server/app/i/[slug]/page_client-reference-manifest.js",
);

if (!existsSync(manifestPath)) {
  throw new Error("Runtime route client-reference manifest was not generated");
}

const manifestSource = readFileSync(manifestPath, "utf8");
const context = { globalThis: {} };
vm.runInNewContext(manifestSource, context);
const manifest = context.globalThis.__RSC_MANIFEST?.["/i/[slug]/page"];
if (!manifest) throw new Error("Runtime route manifest could not be parsed");

const clientModules = Object.entries(manifest.clientModules);
const requiredClientModules = [
  "CatalinaCountdown",
  "CatalinaMusic",
  "CatalinaRsvp",
  "GuestProvider",
];
const forbiddenLegacyModules = [
  "templates/basic-event-v1",
  "templates/editorial-calida-v1",
  "templates/elegante-v1",
  "components/invitations/sections",
];

const runtimeChunks = new Set();
for (const name of requiredClientModules) {
  const matches = clientModules.filter(([modulePath]) => modulePath.includes(name));
  if (matches.length === 0) throw new Error(`Runtime client manifest is missing ${name}`);
  for (const [, reference] of matches) {
    for (const chunk of reference.chunks ?? []) {
      if (typeof chunk === "string" && chunk.endsWith(".js")) runtimeChunks.add(chunk);
    }
  }
}

if (runtimeChunks.size === 0) throw new Error("Runtime client modules have no emitted chunks");

for (const name of forbiddenLegacyModules) {
  for (const [modulePath, reference] of clientModules) {
    if (!modulePath.includes(name)) continue;
    const shared = (reference.chunks ?? []).filter(
      (chunk) => typeof chunk === "string" && runtimeChunks.has(chunk),
    );
    if (shared.length > 0) {
      throw new Error(`Runtime client chunk imports legacy module: ${name}`);
    }
  }
}

function filesUnder(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });
}

const serverFiles = filesUnder(join(buildRoot, "server")).filter((path) => path.endsWith(".js"));
const implementationFiles = serverFiles.filter((path) =>
  readFileSync(path, "utf8").includes("data-runtime-release"),
);
if (implementationFiles.length === 0) {
  throw new Error("Catalina implementation was not found in a compiled server chunk");
}

const pageEntry = join(buildRoot, "server/app/i/[slug]/page.js");
if (existsSync(pageEntry) && readFileSync(pageEntry, "utf8").includes("data-runtime-release")) {
  throw new Error("Catalina implementation was inlined into the runtime route entry");
}

console.log(
  JSON.stringify(
    {
      route: "/i/[slug]",
      clientIsolation: "passed",
      clientChunks: [...runtimeChunks],
      implementationChunks: implementationFiles.map((path) => relative(buildRoot, path)),
      legacyClientModules: 0,
    },
    null,
    2,
  ),
);
