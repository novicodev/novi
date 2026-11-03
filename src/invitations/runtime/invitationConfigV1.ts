import { z } from "zod";
import { NarrativeConfigSchema } from "./narrative";
import {
  RUNTIME_CAPABILITIES,
  SHARED_RUNTIME_COLOR_PALETTES,
  SHARED_RUNTIME_DESIGN_PLAN_KEYS,
  SHARED_RUNTIME_LAYOUT_KEYS,
  SHARED_RUNTIME_SCHEMA_VERSION,
  SHARED_RUNTIME_TYPOGRAPHY_SETS,
} from "./types";
import {
  isSharedRuntimeHeroFocalPointAllowed,
  isSharedRuntimeCapabilitySupportedByLayout,
  isSharedRuntimeLayoutTupleAllowed,
} from "./layouts/catalog";
import {
  isNoviAssetPlacementAllowed,
  NOVI_DECORATION_PLACEMENTS,
  NoviAssetKeySchema,
} from "./noviAssets/catalog";
import { resolveSharedRuntimeTheme } from "./theme";
import { resolveHeroContract } from "./hero/catalog";

export { NarrativeConfigSchema, NarrativeRoleSchema, NarrativeTargetSchema } from "./narrative";

const FingerprintSchema = z.string().regex(/^[a-f0-9]{64}$/);

const RuntimeReleaseV1Schema = z
  .object({ implementationKey: z.literal("shared-runtime"), version: z.literal(1) })
  .strict();

export const InvitationConfigV1ProvenanceSchema = z
  .object({
    source: z.enum(["event-form-answers", "approved-runtime-brief"]),
    sourceRevision: z.number().int().positive(),
    capturedAt: z.iso.datetime({ offset: true }),
    sources: z
      .object({
        facts: z.object({ fingerprint: FingerprintSchema }).strict(),
        brief: z.object({ revision: z.number().int().nonnegative(), fingerprint: FingerprintSchema }).strict(),
        entitlements: z.object({ fingerprint: FingerprintSchema }).strict(),
        assets: z.object({ count: z.number().int().nonnegative().max(24), fingerprint: FingerprintSchema }).strict(),
      })
      .strict(),
  })
  .strict();

/** The minimal factual projection that may be serialized with a runtime document. */
export const PublicFactsConfigSchema = z
  .object({
    event: z
      .object({
        slug: z.string().min(3).max(60),
        name: z.string().min(1).max(120),
        type: z.enum(["xv", "wedding", "birthday", "other", "first-communion"]),
        startsAt: z.iso.datetime({ offset: true }),
        timeZone: z.string().min(1).max(80),
        venue: z
          .object({
            name: z.string().min(1).max(160),
            address: z.string().min(1).max(300),
            mapProvider: z.enum(["google-maps"]).nullable().optional(),
            placeId: z.string().min(1).max(255).nullable().optional(),
          })
          .strict(),
      })
      .strict(),
  })
  .strict();

function isGoogleMapsHref(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return false;
    if (url.hostname === "maps.google.com") return true;
    return (url.hostname === "google.com" || url.hostname === "www.google.com")
      && (url.pathname === "/maps" || url.pathname.startsWith("/maps/"));
  } catch {
    return false;
  }
}

const GoogleMapsLinkSchema = z
  .object({
    provider: z.literal("google-maps"),
    href: z.string().url().max(2_048).refine(isGoogleMapsHref),
  })
  .strict();

const ContentMomentSchema = z
  .object({
    kind: z.enum(["ceremony", "reception", "event"]),
    date: z.string().date(),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    venue: z
      .object({
        name: z.string().min(1).max(200),
        address: z.string().min(1).max(200),
        map: GoogleMapsLinkSchema.optional(),
      })
      .strict(),
  })
  .strict();

/**
 * Fixed editorial slots. The renderer owns their placement; this contract
 * deliberately has no ordered section list or component references.
 */
export const ContentConfigSchema = z
  .object({
    hero: z
      .object({
        title: z.string().min(1).max(120),
        protagonist: z.string().min(1).max(160),
        hosts: z.string().min(1).max(200).optional(),
        venueLabel: z.string().max(200).nullable().optional(),
      })
      .strict(),
    narrative: NarrativeConfigSchema,
    moments: z.array(ContentMomentSchema).min(1).max(3),
    details: z
      .object({
        dressCode: z
          .object({
            code: z.enum(["formal", "semi_formal", "smart_casual", "unspecified"]),
            notes: z.string().min(1).max(200).optional(),
          })
          .strict()
          .optional(),
        reservedColors: z
          .object({
            tokens: z.array(z.enum(["white", "gold", "pink", "black", "red", "blue"])).max(6),
            other: z.string().min(1).max(120).optional(),
          })
          .strict()
          .refine((value) => value.tokens.length > 0 || value.other !== undefined)
          .optional(),
        gifts: z
          .object({
            mode: z.enum(["none", "cash_envelopes", "transfer", "external_registry", "novi_registry", "other"]),
            details: z.string().min(1).max(500).optional(),
          })
          .strict()
          .optional(),
        note: z.string().min(1).max(500).optional(),
      })
      .strict(),
    footer: z
      .object({
        hashtag: z.string().max(120).nullable().optional(),
        message: z.string().max(300).nullable().optional(),
      })
      .strict()
      .nullable()
      .optional(),
  })
  .strict();

const SharedRuntimeVariantsSchema = z.discriminatedUnion("hero", [
  z
    .object({
      hero: z.literal("framed-portrait"),
      details: z.literal("stacked-cards"),
      rsvp: z.literal("inline"),
    })
    .strict(),
  z
    .object({
      hero: z.literal("full-bleed"),
      details: z.literal("timeline"),
      rsvp: z.literal("cta"),
    })
    .strict(),
  z
    .object({
      hero: z.literal("editorial-overlay"),
      details: z.literal("statement"),
      rsvp: z.literal("cta"),
    })
    .strict(),
  z
    .object({
      hero: z.literal("artwork-cover"),
      details: z.literal("split"),
      rsvp: z.literal("inline"),
    })
    .strict(),
]);

export const NoviDecorationReferenceSchema = z
  .object({
    assetKey: NoviAssetKeySchema,
    placement: z.enum(NOVI_DECORATION_PLACEMENTS),
  })
  .strict();

const NoviDecorationsSchema = z.array(NoviDecorationReferenceSchema).max(4);

function validateNoviDecorations(
  decorations: z.infer<typeof NoviDecorationsSchema>,
  ctx: z.RefinementCtx,
) {
  const placements = new Set<string>();
  for (const [index, decoration] of decorations.entries()) {
    if (placements.has(decoration.placement)) {
      ctx.addIssue({
        code: "custom",
        path: ["decorations", index, "placement"],
        message: "Only one Novi decoration may occupy a semantic placement.",
      });
    }
    placements.add(decoration.placement);
    if (!isNoviAssetPlacementAllowed(decoration.assetKey, decoration.placement)) {
      ctx.addIssue({
        code: "custom",
        path: ["decorations", index],
        message: "The Novi asset is not compatible with this semantic placement.",
      });
    }
  }
}

export const DesignConfigSchema = z
  .object({
    plan: z
      .object({ key: z.enum(SHARED_RUNTIME_DESIGN_PLAN_KEYS), revision: z.literal(1) })
      .strict(),
    composition: z
      .object({
        layoutKey: z.enum(SHARED_RUNTIME_LAYOUT_KEYS),
        variants: SharedRuntimeVariantsSchema,
        heroFocalPoint: z.enum(["center", "top", "right", "bottom", "left"]),
      })
      .strict(),
    theme: z
      .object({
        colorPalette: z.enum(SHARED_RUNTIME_COLOR_PALETTES),
        typography: z.enum(SHARED_RUNTIME_TYPOGRAPHY_SETS),
        overrides: z
          .object({
            background: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
            surface: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
            text: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
            muted: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
            primary: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
            accent: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
          })
          .strict()
          .optional(),
      })
      .strict(),
    decorations: NoviDecorationsSchema,
  })
  .strict()
  .superRefine((value, ctx) => validateNoviDecorations(value.decorations, ctx));

const CapabilityFallbackSchema = z.literal("omit");

const WhatsAppRsvpPayloadSchema = z
  .object({
    phone: z.string().regex(/^\d{7,15}$/),
    message: z.string().min(1).max(300).refine((value) => !/[<>]/.test(value)),
    deadline: z.string().date().optional(),
  })
  .strict();

/**
 * Only executable v1 behaviors appear here. Omitted-capability diagnostics
 * remain compiler-private, so a missing payload cannot be advertised publicly.
 */
export const CapabilityConfigSchema = z
  .object({
    countdown: z
      .object({
        payload: z.object({ target: z.literal("event-start") }).strict(),
        fallback: CapabilityFallbackSchema,
      })
      .strict()
      .optional(),
    guestPersonalization: z
      .object({
        payload: z.object({ source: z.literal("invitation-token") }).strict(),
        fallback: CapabilityFallbackSchema,
      })
      .strict()
      .optional(),
    whatsappRsvp: z
      .object({
        payload: WhatsAppRsvpPayloadSchema,
        fallback: CapabilityFallbackSchema,
      })
      .strict()
      .optional(),
  })
  .strict();

const DraftAssetReferenceSchema = z
  .object({
    assetId: z.uuid(),
    role: z.enum(["hero", "gallery", "decoration"]),
    alt: z.string().min(1).max(300),
  })
  .strict();

const PublishedAssetReferenceSchema = z
  .object({
    path: z.string().regex(/^runtime\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.[a-z0-9]+$/),
    role: z.enum(["hero", "gallery", "decoration"]),
    alt: z.string().min(1).max(300),
  })
  .strict();

const InvitationConfigV1BaseSchema = z
  .object({
    schemaVersion: z.literal(SHARED_RUNTIME_SCHEMA_VERSION),
    release: RuntimeReleaseV1Schema,
    provenance: InvitationConfigV1ProvenanceSchema,
    publicFacts: PublicFactsConfigSchema,
    content: ContentConfigSchema,
    design: DesignConfigSchema,
    capabilities: CapabilityConfigSchema,
  })
  .strict();

function validateInvitationConfigV1(
  value: z.infer<typeof InvitationConfigV1BaseSchema>,
  ctx: z.RefinementCtx,
) {
  const { composition, plan, theme } = value.design;
  if (!isSharedRuntimeLayoutTupleAllowed({
    layoutKey: composition.layoutKey,
    designPlanKey: plan.key,
    variants: composition.variants,
  })) {
    ctx.addIssue({
      code: "custom",
      path: ["design", "composition", "layoutKey"],
      message: "design plan, composition and variants must use an approved catalog tuple",
    });
  }
  if (!isSharedRuntimeHeroFocalPointAllowed({
    layoutKey: composition.layoutKey,
    heroFocalPoint: composition.heroFocalPoint,
  })) {
    ctx.addIssue({
      code: "custom",
      path: ["design", "composition", "heroFocalPoint"],
      message: "hero focal point is not compatible with the selected choreography",
    });
  }
  try {
    resolveHeroContract({
      layoutKey: composition.layoutKey,
      mediaFocalPoint: composition.heroFocalPoint,
      hasCornerDecoration: value.design.decorations.some((item) => item.placement === "hero-corners"),
    });
  } catch (error) {
    ctx.addIssue({
      code: "custom",
      path: ["design", "decorations"],
      message: error instanceof Error ? error.message : "Invalid hero safe area",
    });
  }
  try {
    resolveSharedRuntimeTheme({
      layoutKey: composition.layoutKey,
      colorPalette: theme.colorPalette,
      typography: theme.typography,
      overrides: theme.overrides,
    });
  } catch (error) {
    ctx.addIssue({
      code: "custom",
      path: ["design", "theme"],
      message: error instanceof Error ? error.message : "Invalid Shared Runtime theme",
    });
  }

  const enabledCapabilities = [
    value.capabilities.countdown ? "countdown" : null,
    value.capabilities.guestPersonalization ? "guest-personalization" : null,
    value.capabilities.whatsappRsvp ? "rsvp-whatsapp" : null,
  ].filter((capability): capability is (typeof RUNTIME_CAPABILITIES)[number] => capability !== null);
  for (const capability of enabledCapabilities) {
    if (!isSharedRuntimeCapabilitySupportedByLayout({ layoutKey: composition.layoutKey, capability })) {
      ctx.addIssue({
        code: "custom",
        path: ["capabilities"],
        message: `${capability} is not supported by the selected layout`,
      });
    }
  }
}

/** A private candidate may resolve only authorized project-asset IDs. */
export const InvitationConfigV1DraftSchema = InvitationConfigV1BaseSchema.extend({
  assets: z.array(DraftAssetReferenceSchema).max(24),
}).superRefine(validateInvitationConfigV1);

/** A public snapshot contains only newly allocated opaque runtime paths. */
export const InvitationConfigV1PublishedSchema = InvitationConfigV1BaseSchema.extend({
  assets: z.array(PublishedAssetReferenceSchema).max(24),
}).superRefine(validateInvitationConfigV1);

export type PublicFactsConfig = z.infer<typeof PublicFactsConfigSchema>;
export type ContentConfig = z.infer<typeof ContentConfigSchema>;
export type DesignConfig = z.infer<typeof DesignConfigSchema>;
export type CapabilityConfig = z.infer<typeof CapabilityConfigSchema>;
export type NoviDecorationReference = z.infer<typeof NoviDecorationReferenceSchema>;
export type InvitationConfigV1Draft = z.infer<typeof InvitationConfigV1DraftSchema>;
export type InvitationConfigV1Published = z.infer<typeof InvitationConfigV1PublishedSchema>;
export type InvitationConfigV1 = InvitationConfigV1Draft | InvitationConfigV1Published;

// The existing SharedRuntime* document remains the explicitly transitional
// physical v1 representation. It is not accepted here; a later reviewed
// compiler/persistence cutover must connect these schemas atomically.
