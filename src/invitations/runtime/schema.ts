import { z } from "zod";
import { RUNTIME_CAPABILITIES } from "./types";

export const RuntimeReleaseSchema = z.object({
  implementationKey: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .min(3)
    .max(80),
  version: z.number().int().positive(),
});

const RuntimeCapabilitySchema = z.enum(RUNTIME_CAPABILITIES);

export const PublishedInvitationDataSchema = z.object({
  release: RuntimeReleaseSchema,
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
