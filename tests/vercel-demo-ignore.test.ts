import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const repoRoot = path.resolve(__dirname, "..");
const script = path.join(repoRoot, "scripts/vercel-demo-ignore.sh");
const demosDir = path.join(repoRoot, "demos");

// Vercel's Ignored Build Step: exit 0 skips the deployment, exit 1 builds it.
function runIgnore(cwd: string, env: Record<string, string>) {
  return spawnSync("sh", [script], {
    cwd,
    env: { NODE_ENV: "test", PATH: process.env.PATH ?? "", ...env },
    encoding: "utf8",
  }).status;
}

function git(cwd: string, ...args: string[]) {
  return execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...args], {
    cwd,
    encoding: "utf8",
  }).trim();
}

function makeRepo() {
  const root = mkdtempSync(path.join(tmpdir(), "demo-ignore-"));
  git(root, "init", "-q");
  const demo = path.join(root, "demos", "rosa");
  execFileSync("mkdir", ["-p", demo, path.join(root, "src")]);
  writeFileSync(path.join(demo, "index.html"), "v1");
  writeFileSync(path.join(root, "src", "app.ts"), "v1");
  git(root, "add", ".");
  git(root, "commit", "-qm", "init");
  return { root, demo, first: git(root, "rev-parse", "HEAD") };
}

describe("vercel-demo-ignore.sh", () => {
  it("skips every preview deployment", () => {
    const { demo } = makeRepo();
    expect(runIgnore(demo, { VERCEL_ENV: "preview" })).toBe(0);
    expect(runIgnore(demo, {})).toBe(0);
  });

  it("skips production when the demo folder did not change", () => {
    const { root, demo, first } = makeRepo();
    writeFileSync(path.join(root, "src", "app.ts"), "v2");
    git(root, "commit", "-qam", "app only");
    expect(runIgnore(demo, { VERCEL_ENV: "production", VERCEL_GIT_PREVIOUS_SHA: first })).toBe(0);
  });

  it("builds production when the demo folder changed", () => {
    const { demo, first } = makeRepo();
    writeFileSync(path.join(demo, "index.html"), "v2");
    git(demo, "commit", "-qam", "demo change");
    expect(runIgnore(demo, { VERCEL_ENV: "production", VERCEL_GIT_PREVIOUS_SHA: first })).toBe(1);
  });

  it("builds production when the previous deployment cannot be compared", () => {
    const { demo } = makeRepo();
    expect(
      runIgnore(demo, { VERCEL_ENV: "production", VERCEL_GIT_PREVIOUS_SHA: "0".repeat(40) }),
    ).toBe(1);
    expect(runIgnore(demo, { VERCEL_ENV: "production" })).toBe(1);
  });
});

describe("demo vercel.json files", () => {
  const demos = readdirSync(demosDir, { withFileTypes: true }).filter((entry) => entry.isDirectory());

  it.each(demos.map((entry) => entry.name))("%s uses the shared ignore step", (name) => {
    const config = JSON.parse(readFileSync(path.join(demosDir, name, "vercel.json"), "utf8"));
    expect(config.ignoreCommand).toBe("sh ../../scripts/vercel-demo-ignore.sh");
  });

  // These demos are published by hand; see docs/creating-portfolio-astro-demo.md.
  it.each(["jardin-encantado", "vino-editorial", "rosa-ceremonial", "cielo-floral"])(
    "%s never deploys automatically from Git",
    (name) => {
      const config = JSON.parse(readFileSync(path.join(demosDir, name, "vercel.json"), "utf8"));
      expect(config.git).toEqual({ deploymentEnabled: false });
    },
  );
});
