import type { CSSProperties } from "react";
import type { InvitationConfig } from "@/lib/validation/invitation";

/**
 * Pure token → CSS-custom-property mapper (design D2 / ADR-0002 rule 3).
 *
 * Leaf module: imports only types, so any template's compose module can use it
 * without dragging components into its bundle.
 */

/** The 11 nullable invitation theme tokens (InvitationConfig["theme"]). */
export type ThemeTokens = NonNullable<InvitationConfig["theme"]>;

/**
 * Per-template mapping: CSS custom property name → preference chain of tokens.
 * Resolution per entry: first non-nullish token in the chain → else first
 * non-nullish default for that chain → else skip emission.
 */
export type ThemeVarTable = Readonly<
  Record<string, readonly (keyof ThemeTokens)[]>
>;

/**
 * Editorial Cálida var table. Sections consume these names directly
 * (var(--bg-primary), var(--brand), …). Duplicate legacy tokens collapse into
 * preference chains instead of emitting dead aliases.
 *
 * Fonts map ONLY into the reserved slot below — NEVER into --font-serif /
 * --font-sans-editorial (design D1 / ADR-0002 font-cycle rule).
 */
export const EDITORIAL_THEME_VARS: ThemeVarTable = {
  "--bg-primary": ["bgPrimary"],
  "--bg-surface": ["bgSurface"],
  "--text-main": ["textMain"],
  "--text-muted": ["textMuted"],
  "--brand": ["brandPrimary", "primaryColor"],
  "--accent-gold": ["accentGold", "secondaryColor"],
  "--accent-burgundy": ["accentBurgundy"],
  "--accent-pink": ["accentPink"],
  // Reserved font slots (design D2 / ADR-0002 font-cycle rule): the general
  // family slot plus the typography trio (astro-pattern-system A1). Writing
  // fonts into --font-serif itself would recreate the self-referencing cycle
  // that silently disabled Playfair under .template-editorial-calida.
  "--invitation-font-family": ["fontFamily"],
  "--invitation-font-serif": ["fontSerif"],
  "--invitation-font-sans": ["fontSans"],
  "--invitation-font-script": ["fontScript"],
};

/** First non-nullish token of a preference chain within one source object. */
export function firstNonNullish(
  chain: readonly (keyof ThemeTokens)[],
  source: Partial<ThemeTokens> | null | undefined,
): string | null | undefined {
  for (const token of chain) {
    const candidate = source?.[token];
    if (candidate != null) return candidate;
  }
  return null;
}

/**
 * Resolve theme tokens to inline CSS custom properties.
 *
 * - Deterministic and pure: builds a fresh object, never mutates inputs.
 * - Null/absent token → same-chain default → skip emission (never undefined).
 * - Cycle guard: a value containing `var(<name>)` is never written into
 *   `<name>` itself — self-referencing custom properties are guaranteed-invalid
 *   CSS cycles that disable the whole property subtree.
 */
export function themeVars(
  theme: ThemeTokens | null | undefined,
  defaults: Partial<ThemeTokens>,
  table: ThemeVarTable,
): CSSProperties {
  const vars: Record<string, string> = {};

  for (const [name, chain] of Object.entries(table)) {
    // Preference chain over the event's tokens first, then the template defaults
    const value = firstNonNullish(chain, theme) ?? firstNonNullish(chain, defaults);
    if (value == null) continue; // nothing resolves → no emission
    if (value.includes(`var(${name})`)) continue; // cycle guard (design D1)

    vars[name] = value;
  }

  return vars as CSSProperties;
}
