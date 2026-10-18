import type { InvitationConfig } from "../../src/lib/validation/invitation";
import { defaultConfig as basicDefault } from "../../src/invitations/legacy/templates/basic-event-v1/config";
import { generateSlug } from "../../src/lib/slug";

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

function clone(): InvitationConfig {
  return structuredClone(basicDefault);
}

/**
 * A config that passes InvitationConfigSchema AND publishableSchema
 * (event.date + hero.title required) — for publish-flow integration tests.
 * Mirrors createEvent: the row slug is written into event.slug, and the
 * schema requires a valid 3-60 slug.
 */
export function buildPublishableConfig(
  name: string,
  overrides: DeepPartial<InvitationConfig> = {},
): InvitationConfig {
  const base = clone();
  const config: InvitationConfig = {
    ...base,
    event: {
      ...base.event,
      name,
      slug: generateSlug(name),
      date: "2026-12-31",
      ...(overrides.event ?? {}),
    },
    hero: { ...base.hero, title: `Bienvenidos a ${name}`, ...(overrides.hero ?? {}) },
  };
  return config;
}

/** A valid draft that is NOT publishable (missing date and hero title). */
export function buildDraftConfig(
  name = "Draft sin publicar",
  overrides: DeepPartial<InvitationConfig> = {},
): InvitationConfig {
  const config = buildPublishableConfig(name, overrides);
  config.event.date = null;
  config.hero.title = "";
  return config;
}