import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

/**
 * Phase-4 acceptance guards (novi-landing-editorial tasks 4.1–4.4).
 *
 * Approval-style checks over the SHIPPED implementation: each captures
 * required end-state behavior from the public-landing spec and fails
 * `pnpm test` on future drift. Browser-only concerns (breakpoints,
 * crossfade timing, reduced-motion OS setting, JS-disabled scrolling)
 * stay in the manual visual checklist recorded in apply-progress.md.
 */

const REPO = process.cwd();

function readRepo(relPath: string): string {
  return readFileSync(join(REPO, relPath), "utf8");
}

/** Source files under a repo-relative dir (tests excluded so guards never
 *  trip on their own fixtures), matching the source-contracts pattern. */
function listSources(dirRel: string): string[] {
  if (!existsSync(join(REPO, dirRel))) return [];
  const out: string[] = [];
  const walk = (rel: string) => {
    for (const entry of readdirSync(join(REPO, rel), { withFileTypes: true })) {
      const child = `${rel}/${entry.name}`;
      if (entry.isDirectory()) walk(child);
      else if (/\.(ts|tsx|js|jsx|css|html)$/.test(entry.name) && !/\.test\./.test(entry.name))
        out.push(child);
    }
  };
  walk(dirRel);
  return out.sort();
}

describe("acceptance — R1 static, Spanish document", () => {
  it("root layout declares <html lang=\"es\"> and never reverts to en", () => {
    const layout = readRepo("src/app/layout.tsx");
    expect(layout).toMatch(/<html[^>]*lang="es"/);
    expect(layout).not.toMatch(/lang="en"/);
  });

  it("page.tsx performs zero data fetching (RSC without reads ⇒ cacheable)", () => {
    const page = readRepo("src/app/page.tsx").replace(/\/\*[\s\S]*?\*\//g, "");
    const fetchers = page.match(/\b(supabase|createClient|prisma|axios)\b|fetch\s*\(/gi) ?? [];
    expect(fetchers).toEqual([]);
  });
});

describe("acceptance — R7 moodboard fully retired", () => {
  /** Guards target executable references (routes/links/assets), not the
   *  provenance prose in JSDoc/CSS doc headers ("ported from the moodboard…"). */
  function stripComments(code: string): string {
    return code
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "")
      .replace(/<!--[\s\S]*?-->/g, "");
  }

  it("no route, component, or asset reference survives under src/** and public/**", () => {
    const offenders = [
      ...listSources("src"),
      ...listSources("public"),
    ].filter((file) => /moodboard/i.test(stripComments(readRepo(file))));
    expect(offenders).toEqual([]);
  });

  it("public/ ships no moodboard-named file (any extension)", () => {
    const publicDir = join(REPO, "public");
    const hits = existsSync(publicDir)
      ? readdirSync(publicDir).filter((name) => /moodboard/i.test(name))
      : [];
    expect(hits).toEqual([]);
  });
});
