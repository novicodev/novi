import { XvRomanticoDraftSchema, XvRomanticoPublishedSchema } from "../templates/xv-romantico/v1/schema";
import { RosaDraftSchema, RosaPublishedSchema } from "../templates/rosa-ceremonial/v1/schema";
import { LuzDraftSchema, LuzPublishedSchema } from "../templates/luz-de-gracia/v1/schema";
import { z } from "zod";
import {
  RUNTIME_CAPABILITIES,
  SHARED_RUNTIME_COLOR_PALETTES,
  SHARED_RUNTIME_DESIGN_PLAN_KEYS,
  SHARED_RUNTIME_LAYOUT_KEYS,
  SHARED_RUNTIME_SCHEMA_VERSION,
  SHARED_RUNTIME_TYPOGRAPHY_SETS,
} from "./types";
import { isSharedRuntimeLayoutTupleAllowed } from "./layouts/catalog";
import { resolveSharedRuntimeTheme } from "./theme";
import { validatePersistedSharedRuntimeCapabilities } from "./capabilities";
import {
  InvitationConfigV1DraftSchema,
  InvitationConfigV1PublishedSchema,
} from "./invitationConfigV1";

export const RuntimeReleaseSchema = z.object({
  implementationKey: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .min(3)
    .max(80),
  version: z.number().int().positive(),
});

const RuntimeCapabilitySchema = z.enum(RUNTIME_CAPABILITIES);

const SharedRuntimeRsvpSchema = z
  .object({
    channel: z.literal("whatsapp"),
    phone: z.string().regex(/^\d{7,15}$/),
    message: z.string().trim().min(1).max(300).refine((value) => !/[<>]/.test(value)),
    deadline: z.iso.date().optional(),
  })
  .strict();

export const LegacyPublishedInvitationDataSchema = z.object({
  release: RuntimeReleaseSchema.refine((release) => !["rosa-ceremonial", "xv-romantico", "luz-de-gracia"].includes(release.implementationKey), "Authored releases require their exact schema"),
  theme: z
    .object({
      background: z.string().min(1).max(200).optional(),
      surface: z.string().min(1).max(200).optional(),
      text: z.string().min(1).max(200).optional(),
      muted: z.string().min(1).max(200).optional(),
      primary: z.string().min(1).max(200).optional(),
      accent: z.string().min(1).max(200).optional(),
      body: z.string().min(1).max(200).optional(),
      display: z.string().min(1).max(200).optional(),
      script: z.string().min(1).max(200).optional(),
    })
    .strict()
    .optional(),
  event: z.object({
    slug: z.string().min(3).max(60),
    name: z.string().min(1).max(120),
    type: z.string().min(1).max(50),
    startsAt: z.iso.datetime({ offset: true }),
    timeZone: z.string().min(1).max(80),
    venue: z.object({
      name: z.string().min(1).max(160),
      address: z.string().min(1).max(300),
      directionsUrl: z.url().nullable().optional(),
      mapEmbedUrl: z.url().nullable().optional(),
    }),
  }),
  content: z.object({
    hero: z.object({
      eyebrow: z.string().max(160).nullable().optional(),
      kicker: z.string().max(200).nullable().optional(),
      title: z.string().min(1).max(120),
      protagonist: z.string().min(1).max(160),
      venueLabel: z.string().max(200).nullable().optional(),
    }),
    invitation: z.object({
      hostLabel: z.string().max(160).nullable().optional(),
      hosts: z.string().max(240).nullable().optional(),
      invitationLine: z.string().max(240).nullable().optional(),
      heading: z.string().max(240).nullable().optional(),
      paragraphs: z.array(z.string().min(1).max(1200)).max(8),
      signature: z.string().max(200).nullable().optional(),
    }),
    details: z
      .array(
        z.object({
          id: z.string().min(1).max(80),
          title: z.string().min(1).max(160),
          body: z.string().min(1).max(600),
          colors: z.array(z.string().min(1).max(40)).max(12).optional(),
        }),
      )
      .max(12),
    footer: z
      .object({
        hashtag: z.string().max(120).nullable().optional(),
        message: z.string().max(300).nullable().optional(),
      })
      .nullable()
      .optional(),
  }),
  assets: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        kind: z.enum(["hero", "gallery", "decoration"]),
        src: z.string().min(1),
        alt: z.string().max(300),
      }),
    )
    .max(24),
  capabilities: z.array(RuntimeCapabilitySchema).max(RUNTIME_CAPABILITIES.length),
  rsvp: z
    .object({
      channel: z.literal("whatsapp"),
      phone: z.string().min(6).max(24),
      message: z.string().min(1).max(600),
      deadline: z.iso.datetime({ offset: true }).nullable().optional(),
    })
    .nullable(),
  music: z
    .object({
      src: z.string().min(1),
      title: z.string().min(1).max(160),
      artist: z.string().max(160).nullable().optional(),
    })
    .nullable(),
});

const SharedRuntimeDraftAssetSchema = z
  .object({
    assetId: z.uuid(),
    role: z.enum(["hero", "gallery", "decoration"]),
    alt: z.string().min(1).max(300),
  })
  .strict();

const SharedRuntimePublishedAssetSchema = z
  .object({
    path: z.string().regex(/^runtime\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.[a-z0-9]+$/),
    role: z.enum(["hero", "gallery", "decoration"]),
    alt: z.string().min(1).max(300),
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

/**
 * Closed, data-only contract reserved for the future shared renderer. It is
 * valid data today, but intentionally has no registry loader in Issue 1.
 */
function validateSharedRuntimeDocument(
  value: {
    layoutKey: (typeof SHARED_RUNTIME_LAYOUT_KEYS)[number];
    capabilities: (typeof RUNTIME_CAPABILITIES)[number][];
    resolvedDesignPlan: { key: (typeof SHARED_RUNTIME_DESIGN_PLAN_KEYS)[number] };
    variants: z.infer<typeof SharedRuntimeVariantsSchema>;
    themeTokens: {
      colorPalette: (typeof SHARED_RUNTIME_COLOR_PALETTES)[number];
      typography: (typeof SHARED_RUNTIME_TYPOGRAPHY_SETS)[number];
      overrides?: Record<string, string>;
    };
    rsvp?: { channel: "whatsapp"; phone: string; message: string; deadline?: string } | null;
  },
  ctx: z.RefinementCtx,
) {
  if (
    !isSharedRuntimeLayoutTupleAllowed({
      layoutKey: value.layoutKey,
      designPlanKey: value.resolvedDesignPlan.key,
      variants: value.variants,
    })
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["layoutKey"],
      message: "layoutKey, resolvedDesignPlan and variants must use an approved catalog tuple",
    });
  }
  try {
    resolveSharedRuntimeTheme({
      layoutKey: value.layoutKey,
      colorPalette: value.themeTokens.colorPalette,
      typography: value.themeTokens.typography,
      overrides: value.themeTokens.overrides,
    });
  } catch (error) {
    ctx.addIssue({
      code: "custom",
      path: ["themeTokens"],
      message: error instanceof Error ? error.message : "Invalid Shared Runtime theme",
    });
  }
  for (const issue of validatePersistedSharedRuntimeCapabilities({
    release: { implementationKey: "shared-runtime", version: 1 },
    layoutKey: value.layoutKey,
    capabilities: value.capabilities,
  })) {
    ctx.addIssue({
      code: "custom",
      path: ["capabilities"],
      message: `Capability ${issue.capability} must be omitted: ${issue.reason}.`,
    });
  }
  const hasWhatsAppRsvp = value.capabilities.includes("rsvp-whatsapp");
  if (hasWhatsAppRsvp !== Boolean(value.rsvp)) {
    ctx.addIssue({
      code: "custom",
      path: ["rsvp"],
      message: "WhatsApp RSVP requires both its capability and a normalized payload.",
    });
  }
}

const SharedRuntimeDocumentBaseSchema = z
  .object({
    schemaVersion: z.literal(SHARED_RUNTIME_SCHEMA_VERSION),
    release: z
      .object({ implementationKey: z.literal("shared-runtime"), version: z.literal(1) })
      .strict(),
    provenance: z
      .object({
        source: z.enum(["event-form-answers", "approved-runtime-brief"]),
        sourceRevision: z.number().int().positive(),
        capturedAt: z.iso.datetime({ offset: true }),
        sources: z
          .object({
            facts: z.object({ fingerprint: z.string().regex(/^[a-f0-9]{64}$/) }).strict(),
            brief: z.object({ revision: z.number().int().nonnegative(), fingerprint: z.string().regex(/^[a-f0-9]{64}$/) }).strict(),
            assets: z.object({ count: z.number().int().nonnegative().max(24), fingerprint: z.string().regex(/^[a-f0-9]{64}$/) }).strict(),
          })
          .strict(),
      })
      .strict(),
    facts: z
      .object({
        event: z
          .object({
            slug: z.string().min(3).max(60),
            name: z.string().min(1).max(120),
            type: z.enum(["xv", "wedding", "birthday", "other"]),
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
      .strict(),
    content: z
      .object({
        hero: z
          .object({
            eyebrow: z.string().max(160).nullable().optional(),
            title: z.string().min(1).max(120),
            protagonist: z.string().min(1).max(160),
            venueLabel: z.string().max(200).nullable().optional(),
          })
          .strict(),
        invitation: z
          .object({
            heading: z.string().max(240).nullable().optional(),
            paragraphs: z.array(z.string().min(1).max(1200)).max(8),
            signature: z.string().max(200).nullable().optional(),
          })
          .strict(),
        details: z
          .array(
            z
              .object({
                kind: z.enum(["dress-code", "gifts", "schedule", "note"]),
                title: z.string().min(1).max(160),
                body: z.string().min(1).max(600),
              })
              .strict(),
          )
          .max(4),
        footer: z
          .object({
            hashtag: z.string().max(120).nullable().optional(),
            message: z.string().max(300).nullable().optional(),
          })
          .strict()
          .nullable()
          .optional(),
      })
      .strict(),
    capabilities: z.array(RuntimeCapabilitySchema).max(RUNTIME_CAPABILITIES.length),
    rsvp: SharedRuntimeRsvpSchema.nullable().optional(),
    designPreferences: z
      .object({
        mood: z.enum(["romantic", "editorial", "celebratory"]),
        density: z.enum(["airy", "balanced"]),
        motion: z.enum(["none", "subtle"]),
      })
      .strict(),
    resolvedDesignPlan: z
      .object({ key: z.enum(SHARED_RUNTIME_DESIGN_PLAN_KEYS), revision: z.literal(1) })
      .strict(),
    layoutKey: z.enum(SHARED_RUNTIME_LAYOUT_KEYS),
    variants: SharedRuntimeVariantsSchema,
    themeTokens: z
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
    assets: z.array(SharedRuntimeDraftAssetSchema).max(24),
  })
  .strict();

export const SharedRuntimeDraftDocumentSchema = SharedRuntimeDocumentBaseSchema.superRefine(
  validateSharedRuntimeDocument,
);

export const SharedRuntimePublishedDocumentSchema = SharedRuntimeDocumentBaseSchema.extend({
  assets: z.array(SharedRuntimePublishedAssetSchema).max(24),
}).superRefine(validateSharedRuntimeDocument);

/** @deprecated Use the explicit draft or published schema at the persistence boundary. */
export const SharedRuntimeDocumentSchema = SharedRuntimeDraftDocumentSchema;

/** Drafts resolve private asset IDs; published snapshots carry opaque public paths only. */
export const RuntimeDraftDocumentSchema = z.union([
  LegacyPublishedInvitationDataSchema,
  SharedRuntimeDraftDocumentSchema,
  InvitationConfigV1DraftSchema,
  RosaDraftSchema,
  LuzDraftSchema,
  XvRomanticoDraftSchema,
]);

/**
 * Compatibility boundary for persisted runtime JSON. Legacy documents keep
 * their original schema; shared-runtime@1 is explicitly versioned and closed.
 */
export const PublishedInvitationDataSchema = z.union([
  LegacyPublishedInvitationDataSchema,
  SharedRuntimePublishedDocumentSchema,
  InvitationConfigV1PublishedSchema,
  RosaPublishedSchema,
  LuzPublishedSchema,
  XvRomanticoPublishedSchema,
]);

export const RuntimeDocumentSchema = PublishedInvitationDataSchema;
