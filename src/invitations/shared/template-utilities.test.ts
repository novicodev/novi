import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/**
 * Template-scoped inv-* utilities (spec: shared-primitives — A4).
 *
 * Guards the A4 contract directly on globals.css: keyframes are
 * document-global, so they MUST be prefixed (`inv-name-shine` /
 * `inv-float-arrow` — the `landing-*` discipline of ADR-0003 by analogy);
 * the utilities MUST live under the `.template-*` wrapper scope
 * (`[class^="template-"]`, sibling scope of `.landing` — never inside it);
 * bodies MUST be hexless (source-contracts case 4 analogue) with zero
 * custom-property self-references (case 1 analogue); and
 * `prefers-reduced-motion` MUST disable the animation to a static state.
 * The dual meaning of the `inv-*` prefix (`.landing` showcase classes/tokens
 * vs these `.template-*` utilities) MUST be declared in a comment.
 */

const REPO = process.cwd();

const RAW = () => readFileSync(`${REPO}/src/app/globals.css`, "utf8");
/** Comments stripped — guards target executable declarations, not prose. */
const GLOBALS = () => RAW().replace(/\/\*[\s\S]*?\*\//g, "");

/** Top-level rule blocks ({selector}{body}) via brace-depth scan. */
function ruleBlocks(css: string): { selector: string; body: string }[] {
  const blocks: { selector: string; body: string }[] = [];
  let depth = 0;
  let braceStart = -1;
  let blockStart = 0;
  for (let i = 0; i < css.length; i++) {
    if (css[i] === "{") {
      if (depth === 0) {
        braceStart = i;
        blockStart = css.lastIndexOf("}", i - 1) + 1;
      }
      depth++;
    } else if (css[i] === "}") {
      depth--;
      if (depth === 0 && braceStart !== -1) {
        blocks.push({
          selector: css.slice(blockStart, braceStart).trim(),
          body: css.slice(braceStart + 1, i),
        });
        braceStart = -1;
      }
    }
  }
  return blocks;
}

describe("template-scoped inv-* utilities (A4)", () => {
  describe("prefixed keyframes avoid collision", () => {
    it("declares the prefixed keyframes inv-name-shine and inv-float-arrow", () => {
      const css = GLOBALS();
      expect(/@keyframes\s+inv-name-shine\b/.test(css)).toBe(true);
      expect(/@keyframes\s+inv-float-arrow\b/.test(css)).toBe(true);
    });

    it("leaves no generic unprefixed keyframe (name-shine / float-arrow)", () => {
      const css = GLOBALS();
      expect(css.match(/@keyframes\s+name-shine\b/g) ?? []).toEqual([]);
      expect(css.match(/@keyframes\s+float-arrow\b/g) ?? []).toEqual([]);
    });
  });

  describe("scoped under .template-*, never inside .landing", () => {
    it("every .inv-name-shine / .inv-float-arrow rule lives under a template scope selector", () => {
      const blocks = ruleBlocks(GLOBALS());
      const utilityBlocks = blocks.filter((b) =>
        /\.inv-(name-shine|float-arrow)\b/.test(b.selector)
      );
      expect(utilityBlocks.length).toBeGreaterThanOrEqual(2);
      for (const block of utilityBlocks) {
        expect(block.selector, `selector: ${block.selector}`).toContain("template-");
        expect(block.selector, `selector: ${block.selector}`).not.toContain(".landing");
      }
    });

    it("shares no selector between the .landing showcase and the utilities", () => {
      const blocks = ruleBlocks(GLOBALS());
      const collision = blocks.filter(
        (b) =>
          /\.landing/.test(b.selector) &&
          /\.inv-(name-shine|float-arrow)/.test(b.selector)
      );
      expect(collision).toEqual([]);
    });
  });

  describe("hexless and self-reference-free bodies", () => {
    it("the inv-* utility and keyframe bodies carry zero raw hexes", () => {
      const blocks = ruleBlocks(GLOBALS());
      const invBlocks = blocks.filter((b) =>
        /inv-(name-shine|float-arrow)/.test(b.selector)
      );
      expect(invBlocks.length).toBeGreaterThanOrEqual(4); // 2 utilities + 2 keyframes
      for (const block of invBlocks) {
        const hexes = block.body.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
        expect(hexes, `body of: ${block.selector}`).toEqual([]);
      }
    });

    it("the inv-* blocks declare no self-referencing custom property (--x: var(--x))", () => {
      const blocks = ruleBlocks(GLOBALS());
      const invBlocks = blocks.filter((b) =>
        /inv-(name-shine|float-arrow)/.test(b.selector)
      );
      const selfRef = /--([\w-]+)\s*:[^;]*?var\(\s*--\1\s*\)/g;
      for (const block of invBlocks) {
        const violations = block.body.match(selfRef) ?? [];
        expect(violations, `body of: ${block.selector}`).toEqual([]);
      }
    });
  });

  describe("reduced motion respected", () => {
    it("prefers-reduced-motion disables both animations", () => {
      const css = GLOBALS();
      const rm = css.match(
        /@media\s*\([^)]*prefers-reduced-motion:\s*reduce[^)]*\)[^{]*\{[\s\S]*?inv-name-shine[\s\S]*?inv-float-arrow[\s\S]*?animation:\s*none/
      );
      expect(rm).not.toBeNull();
    });

    it("restores a static visible text state for inv-name-shine (no transparent ghost)", () => {
      const css = GLOBALS();
      const staticState = css.match(
        /@media\s*\([^)]*prefers-reduced-motion:\s*reduce[^)]*\)[^{]*\{[\s\S]*?inv-name-shine[\s\S]*?-webkit-text-fill-color:\s*currentColor/
      );
      expect(staticState).not.toBeNull();
    });
  });

  describe("dual meaning of inv-* declared", () => {
    it("a comment names both scopes: the .landing showcase and the .template-* utilities", () => {
      const comments = RAW().match(/\/\*[\s\S]*?\*\//g) ?? [];
      const dual = comments.find(
        (c) => c.includes("inv-*") && c.includes("landing") && c.includes("template-")
      );
      expect(dual).toBeDefined();
    });
  });
});