import { AttributionSchema } from "@/lib/analytics/contracts";
import { z } from "zod";
import {
  getPortfolioFamily,
  portfolioFamilySlugs,
  portfolioVariantSlugs,
} from "@/lib/portfolio/catalog";

import { designEligibilityError } from "@/lib/commercial/eligibility";
import { CommercialAddonSelectionSchema } from "@/lib/commercial/addons";
import { RequestQuoteSchema } from "@/lib/commercial/quote";

const CONTACT_NAME_MAX = 100;
const CONTACT_VALUE_MAX = 160;
const MESSAGE_MAX = 500;
const IDempotencyKey = /^[A-Za-z0-9_-]{16,128}$/;
const noMarkup = (message: string) => !/[<>]/.test(message);
const validCalendarDate = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

/** Structural compatibility for locating a historical retry; never authorizes a new insert. */
export const ServiceRequestReplaySchema = z
  .object({
    contactName: z.string().trim().min(2).max(CONTACT_NAME_MAX).refine(noMarkup, "Texto inválido"),
    contactChannel: z.enum(["whatsapp", "email"]),
    contactValue: z.string().trim().min(3).max(CONTACT_VALUE_MAX).refine(noMarkup, "Texto inválido"),
    eventType: z.enum(["boda", "xv", "cumpleanos", "otro", "first-communion"]),
    eventDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida")
      .refine(validCalendarDate, "Fecha inválida")
      .optional(),
    message: z.string().trim().max(MESSAGE_MAX).refine(noMarkup, "Texto inválido").optional(),
    requestedAddons: CommercialAddonSelectionSchema.optional(),
    attribution: AttributionSchema.nullable().optional(),
    reviewedQuote: RequestQuoteSchema.optional(),
    consent: z.literal(true),
    honeypot: z.string().max(200).optional(),
    idempotencyKey: z.string().regex(IDempotencyKey, "Clave inválida"),
    familySlug: z.enum(portfolioFamilySlugs).optional(),
    variantSlug: z.enum(portfolioVariantSlugs).optional(),
    /** Transitional input support for clients that still submit the old family-only key. */
    designSlug: z.enum(portfolioFamilySlugs).optional(),
  })
  .superRefine((value, context) => {
    const isEmail = value.contactChannel === "email";
    const valid = isEmail
      ? z.email().safeParse(value.contactValue).success
      : /^[+\d][\d\s().-]{6,}$/.test(value.contactValue);
    if (!valid) {
      context.addIssue({
        code: "custom",
        path: ["contactValue"],
        message: isEmail ? "Email inválido" : "WhatsApp inválido",
      });
    }

    const hasNewSelection = value.familySlug !== undefined || value.variantSlug !== undefined;
    if (hasNewSelection && (!value.familySlug || !value.variantSlug || value.designSlug)) {
      context.addIssue({
        code: "custom",
        path: ["variantSlug"],
        message: "Selección de diseño incompleta",
      });
    }

    const familySlug = value.familySlug ?? value.designSlug;
    const family = familySlug ? getPortfolioFamily(familySlug) : undefined;
    const variantSlug = value.variantSlug ?? family?.primaryVariant;
    const variant = family?.variants.find(({ slug }) => slug === variantSlug);
    if (family && variantSlug && !variant) {
      context.addIssue({
        code: "custom",
        path: ["variantSlug"],
        message: "La variante no pertenece a esta familia",
      });
    }
    const combinedMessage = [
      family && variant ? `Diseño elegido: ${family.name} · ${variant.name}` : undefined,
      value.message,
    ].filter(Boolean).join("\n\n");
    if (combinedMessage.length > MESSAGE_MAX) {
      context.addIssue({
        code: "custom",
        path: ["message"],
        message: "El mensaje es demasiado largo",
      });
    }
  });

export const ServiceRequestSchema = ServiceRequestReplaySchema.superRefine((value, context) => {
  const normalized = normalizeServiceRequest(value);
  if (!normalized.familySlug || !normalized.variantSlug) return;
  const error = designEligibilityError(normalized.familySlug, normalized.variantSlug, normalized.eventType);
  if (error) context.addIssue({ code: "custom", path: ["eventType"], message: error });
});

export type ServiceRequestInput = z.infer<typeof ServiceRequestSchema>;

export function normalizeServiceRequest(input: ServiceRequestInput): ServiceRequestInput {
  const familySlug = input.familySlug ?? input.designSlug;
  const family = familySlug ? getPortfolioFamily(familySlug) : undefined;
  return {
    ...input,
    familySlug,
    variantSlug: input.variantSlug ?? family?.primaryVariant,
    designSlug: undefined,
    eventDate: input.eventDate || undefined,
    message: input.message || undefined,
    honeypot: input.honeypot || "",
  };
}
