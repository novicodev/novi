import type {
  ContentConfig,
  InvitationConfigV1Draft,
  InvitationConfigV1Published,
} from "./invitationConfigV1";
import { projectNarrative } from "./narrative";
import { deriveContentProfile } from "./composition/contentProfile";
import { resolveSharedRuntimeTheme } from "./theme";
import type {
  InvitationGuest,
  SharedRuntimeInvitationData,
  SharedRuntimeResolvedAsset,
} from "./types";

const dressCodeLabels: Record<NonNullable<ContentConfig["details"]["dressCode"]>["code"], string> = {
  formal: "Formal",
  semi_formal: "Semiformal",
  smart_casual: "Casual elegante",
  unspecified: "Por confirmar",
};

const giftLabels: Record<NonNullable<ContentConfig["details"]["gifts"]>["mode"], string> = {
  none: "Sin regalos",
  cash_envelopes: "Lluvia de sobres",
  transfer: "Transferencia",
  external_registry: "Mesa de regalos externa",
  novi_registry: "Mesa de regalos Novi",
  other: "Otra indicación",
};

const colorLabels: Record<NonNullable<ContentConfig["details"]["reservedColors"]>["tokens"][number], string> = {
  white: "blanco",
  gold: "dorado",
  pink: "rosado",
  black: "negro",
  red: "rojo",
  blue: "azul",
};

function renderDetails(details: ContentConfig["details"]): SharedRuntimeInvitationData["content"]["details"] {
  const rendered: SharedRuntimeInvitationData["content"]["details"] = [];
  if (details.dressCode) {
    rendered.push({
      kind: "dress-code",
      title: "Código de vestuario",
      body: [dressCodeLabels[details.dressCode.code], details.dressCode.notes].filter(Boolean).join(" · "),
    });
  }
  if (details.reservedColors) {
    rendered.push({
      kind: "note",
      title: "Colores reservados",
      body: [
        ...details.reservedColors.tokens.map((color) => colorLabels[color]),
        details.reservedColors.other,
      ].filter(Boolean).join(", "),
    });
  }
  if (details.gifts) {
    rendered.push({
      kind: "gifts",
      title: "Regalos",
      body: [giftLabels[details.gifts.mode], details.gifts.details].filter(Boolean).join(" · "),
    });
  }
  if (details.note) rendered.push({ kind: "note", title: "Información importante", body: details.note });
  return rendered;
}

/**
 * Renderer-only projection. It does not persist another configuration and it
 * never changes which draft was approved or published.
 */
export function renderInvitationConfigV1(input: {
  config: InvitationConfigV1Draft | InvitationConfigV1Published;
  assets: SharedRuntimeResolvedAsset[];
  guest?: InvitationGuest | null;
}): SharedRuntimeInvitationData {
  const { config } = input;
  const capabilities = [
    config.capabilities.countdown ? "countdown" as const : null,
    config.capabilities.guestPersonalization ? "guest-personalization" as const : null,
    config.capabilities.whatsappRsvp ? "rsvp-whatsapp" as const : null,
  ].filter((value): value is "countdown" | "guest-personalization" | "rsvp-whatsapp" => value !== null);

  return {
    schemaVersion: 1,
    release: config.release,
    provenance: config.provenance,
    facts: config.publicFacts,
    content: {
      hero: config.content.hero,
      invitation: { paragraphs: [] },
      details: renderDetails(config.content.details),
      footer: config.content.footer,
    },
    capabilities,
    designPreferences: { mood: "editorial", density: "balanced", motion: "subtle" },
    resolvedDesignPlan: config.design.plan,
    layoutKey: config.design.composition.layoutKey,
    variants: config.design.composition.variants,
    themeTokens: config.design.theme,
    assets: input.assets,
    decorations: config.design.decorations,
    heroFocalPoint: config.design.composition.heroFocalPoint,
    moments: config.content.moments,
    narrative: projectNarrative(config.content.narrative),
    guest: input.guest ?? null,
    rsvp: config.capabilities.whatsappRsvp
      ? { channel: "whatsapp", ...config.capabilities.whatsappRsvp.payload }
      : null,
    music: null,
    theme: resolveSharedRuntimeTheme({
      layoutKey: config.design.composition.layoutKey,
      colorPalette: config.design.theme.colorPalette,
      typography: config.design.theme.typography,
      overrides: config.design.theme.overrides,
    }),
    compositionProfile: deriveContentProfile({
      content: config.content,
      capabilities: config.capabilities,
      assets: config.assets,
    }),
  };
}
