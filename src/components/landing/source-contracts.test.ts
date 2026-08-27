import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { TemplateIdSchema } from "@/lib/validation/event";

/**
 * public-landing source-contract guards (spec R8).
 * Reads repo sources relative to the repo root (vitest runs from there)
 * and fails `pnpm test` on any drift from the novi-landing-editorial
 * declared contracts: font-var ownership, scoped token confinement,
 * server-only purity, and registry parity.
 *
 * Case 5 (moodboard snapshot-then-deletion) lands in PR3 — see tasks.md.
 */

const REPO = process.cwd();

function readRepo(relPath: string): string {
  return readFileSync(join(REPO, relPath), "utf8");
}

/** Source files (tests excluded so guards never trip on their own fixtures). */
function listSources(dirRel: string): string[] {
  if (!existsSync(join(REPO, dirRel))) return [];
  const out: string[] = [];
  const walk = (rel: string) => {
    for (const entry of readdirSync(join(REPO, rel), { withFileTypes: true })) {
      const child = `${rel}/${entry.name}`;
      if (entry.isDirectory()) walk(child);
      else if (/\.(ts|tsx|js|jsx|css)$/.test(entry.name) && !/\.test\./.test(entry.name))
        out.push(child);
    }
  };
  walk(dirRel);
  return out.sort();
}

function stripCssComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

/** Guards target executable occurrences (directives/classes), so prose
 *  mentions in doc comments must not trip the textual scans. */
function stripJsComments(code: string): string {
  return code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

function countMatches(re: RegExp, source: string): number {
  return source.match(re)?.length ?? 0;
}

const GLOBALS = () => stripCssComments(readRepo("src/app/globals.css"));
const LAYOUT = () => readRepo("src/app/layout.tsx");

describe("public-landing source contracts (R8)", () => {
  describe("case 1 — zero self-referencing custom properties", () => {
    it("no --x declaration in globals.css references var(--x)", () => {
      const selfRefRe = /--([\w-]+)\s*:[^;]*?var\(\s*--\1\s*\)/g;
      const violations = GLOBALS().match(selfRefRe) ?? [];
      expect(violations).toEqual([]);
    });
  });

  describe("case 2a — --font-serif is owned solely by the Playfair import", () => {
    it("layout.tsx assigns variable --font-serif exactly once", () => {
      expect(countMatches(/variable:\s*"--font-serif"/g, LAYOUT())).toBe(1);
    });

    it("globals.css never redeclares --font-serif", () => {
      expect(countMatches(/--font-serif\s*:/g, GLOBALS())).toBe(0);
    });
  });

  describe("case 2b — Instrument Serif lives only under --font-instrument-serif", () => {
    it("layout.tsx assigns variable --font-instrument-serif exactly once", () => {
      expect(countMatches(/variable:\s*"--font-instrument-serif"/g, LAYOUT())).toBe(1);
    });

    it("no source redeclares --font-instrument-serif as a custom property", () => {
      const redeclarations = listSources("src").filter((file) =>
        /--font-instrument-serif\s*:/.test(readRepo(file))
      );
      expect(redeclarations).toEqual([]);
    });
  });

  describe("case 3 — js-ready is forbidden on the landing", () => {
    it("no landing component nor page.tsx references the scroll-lock class", () => {
      const offenders = [
        ...listSources("src/components/landing"),
        "src/app/page.tsx",
      ].filter((file) => stripJsComments(readRepo(file)).includes("js-ready"));
      expect(offenders).toEqual([]);
    });
  });

  describe("case 4 — brand hexes are confined to the .landing block (R2)", () => {
    function landingBlockRange(css: string): [number, number] | null {
      const selectorAt = css.search(/(?:^|\n)\s*\.landing\s*\{/);
      if (selectorAt === -1) return null;
      const braceStart = css.indexOf("{", selectorAt);
      let depth = 0;
      for (let i = braceStart; i < css.length; i++) {
        if (css[i] === "{") depth++;
        else if (css[i] === "}") {
          depth--;
          if (depth === 0) return [braceStart + 1, i];
        }
      }
      return null;
    }

    it("all raw hex literals sit inside .landing (>=4 inside, 0 outside)", () => {
      const css = GLOBALS();
      const range = landingBlockRange(css);
      const inside: string[] = [];
      const outside: string[] = [];
      const hexAt = /#[0-9a-fA-F]{3,8}\b/g;
      for (const match of css.matchAll(hexAt)) {
        if (range && match.index >= range[0] && match.index < range[1])
          inside.push(match[0]);
        else outside.push(match[0]);
      }
      expect(outside).toEqual([]);
      expect(inside.length).toBeGreaterThanOrEqual(4);
    });
  });

  describe("case 5a — moodboard is absent from public/ (R7, PR3)", () => {
    it("public/moodboard.html does not exist", () => {
      expect(existsSync(join(REPO, "public/moodboard.html"))).toBe(false);
    });

    it("a committed snapshot is reachable (change folder or archive glob)", () => {
      const changePath = join(
        REPO,
        "openspec/changes/novi-landing-editorial/assets/moodboard-snapshot.html",
      );
      const archiveDir = join(REPO, "openspec/changes/archive");
      let archiveHit = false;
      if (existsSync(archiveDir)) {
        archiveHit = readdirSync(archiveDir).some((d) =>
          d.includes("novi-landing-editorial"),
        );
      }
      expect(existsSync(changePath) || archiveHit).toBe(true);
    });
  });

  describe("case 5b — hero crossfade CSS is in place (R4, PR2)", () => {
    it("declares the prefixed keyframes landing-swap and landing-swap-back", () => {
      const css = GLOBALS();
      expect(/@keyframes\s+landing-swap\b/.test(css)).toBe(true);
      expect(/@keyframes\s+landing-swap-back\b/.test(css)).toBe(true);
    });

    it("animates .hero-layer-a and .hero-layer-b via the prefixed names", () => {
      const css = GLOBALS();
      expect(/\.hero-layer-a\b[^{]*\{[^}]*landing-swap-back/.test(css)).toBe(
        true
      );
      expect(/\.hero-layer-b\b[^{]*\{[^}]*landing-swap\b/.test(css)).toBe(true);
    });

    it("ships a prefers-reduced-motion rule that hides layer-b / freezes layer-a", () => {
      const css = GLOBALS();
      const rm = css.match(
        /@media\s*\([^)]*prefers-reduced-motion:\s*reduce[^)]*\)[^{]*\{[\s\S]*?\.hero-layer-b[\s\S]*?display:\s*none/
      );
      expect(rm).not.toBeNull();
      const freeze = css.match(
        /@media\s*\([^)]*prefers-reduced-motion:\s*reduce[^)]*\)[^{]*\{[\s\S]*?\.hero-layer-a[\s\S]*?animation:\s*none/
      );
      expect(freeze).not.toBeNull();
    });

    it("keeps every new raw hex inside the .landing block (PR2 mini palette)", () => {
      const css = GLOBALS();
      const hexes = css.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
      // PR1 had 4 brand hexes; PR2 adds the mini-invitation palette
      // (--inv-xv-a/b, --inv-white, --inv-photo-a/b/ink) — all declared
      // inside .landing so descendants can consume via var().
      expect(hexes.length).toBeGreaterThanOrEqual(4);
    });
  });

  describe("case 6 — template registry schema stays untouched", () => {
    it("TemplateIdSchema.options deep-equals the three shipped templates", () => {
      expect([...TemplateIdSchema.options]).toEqual([
        "basic-event-v1",
        "editorial-calida-v1",
        "elegante-v1",
      ]);
    });
  });

  describe("case 7 — landing components are server-only (R6)", () => {
    it('zero "use client" directives under src/components/landing/**', () => {
      const clientFiles = listSources("src/components/landing").filter(
        (file) =>
          /\.tsx?$/.test(file) &&
          /['"]use client['"]/.test(stripJsComments(readRepo(file)))
      );
      expect(clientFiles).toEqual([]);
    });
  });
});
