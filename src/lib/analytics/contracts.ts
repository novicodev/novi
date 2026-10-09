import { z } from "zod";
import { portfolioFamilySlugs } from "@/lib/portfolio/catalog";
import { CommercialAddonSelectionSchema } from "@/lib/commercial/addons";

const campaign = z.string().min(1).max(100).regex(/^[\p{L}\p{N} _.-]+$/u);
const fbc = z.string().max(256).regex(/^fb\.[12]\.\d{10,13}\.[A-Za-z0-9_-]{1,180}$/);
const fbp = z.string().max(256).regex(/^fb\.[12]\.\d{10,13}\.\d{1,64}$/);
const advertisingId = z.string().min(1).max(256).regex(/^[A-Za-z0-9_.-]+$/);
export const ATTRIBUTION_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
export const AttributionSchema = z.object({
  utm_source: campaign.optional(), utm_medium: campaign.optional(), utm_campaign: campaign.optional(),
  utm_content: campaign.optional(), utm_term: campaign.optional(),
  advertising_consent: z.literal(true).optional(),
  fbclid: advertisingId.optional(), _fbc: fbc.optional(), _fbp: fbp.optional(),
}).strict().refine((value) => value.advertising_consent || !(value.fbclid || value._fbc || value._fbp)).refine((value) => !value.fbclid || !value._fbc || value._fbc.endsWith(`.${value.fbclid}`));
export type Attribution = z.infer<typeof AttributionSchema>;

export function firstAttribution(existing: Attribution | null, params: URLSearchParams, advertisingConsent = false): Attribution | null {
  if (existing) return existing;
  const result: Record<string, unknown> = {};
  for (const key of ATTRIBUTION_KEYS) {
    const value = params.get(key);
    if (value && campaign.safeParse(value).success) result[key] = value;
  }
  if (advertisingConsent) {
    for (const key of ["fbclid", "_fbc", "_fbp"]) {
      const value = params.get(key);
      const schema = key === "_fbc" ? fbc : key === "_fbp" ? fbp : advertisingId;
      if (value && schema.safeParse(value).success) result[key] = value;
    }
    if (typeof result.fbclid === "string" && typeof result._fbc === "string" && !result._fbc.endsWith(`.${result.fbclid}`)) delete result._fbc;
    if (result.fbclid || result._fbc || result._fbp) result.advertising_consent = true;
  }
  return Object.keys(result).length ? AttributionSchema.parse(result) : null;
}

const design = z.enum(portfolioFamilySlugs);
const empty = z.object({}).strict();
const occurrenceId = z.uuid();
const requestReference = z.string().regex(/^sol-[a-f0-9]{12}$/);
const addon = CommercialAddonSelectionSchema.element;
const publicEvent = <N extends string, S extends z.ZodType>(name: N, payload: S) => z.object({ name: z.literal(name), occurrenceId, payload, attribution: AttributionSchema.nullable().optional() }).strict();
export const PublicEventSchema = z.discriminatedUnion("name", [
  publicEvent("ViewCatalog", empty),
  publicEvent("ViewDesign", z.object({ designId: design }).strict()),
  publicEvent("StartConfiguration", z.object({ designId: design }).strict()),
  publicEvent("AddonSelected", z.object({ designId: design, addonId: addon, selected: z.boolean() }).strict()),
  publicEvent("WhatsAppClick", z.object({ reference: requestReference }).strict()),
]);
export type PublicEvent = z.infer<typeof PublicEventSchema>;

export const ConversionEvidenceSchema = z.object({
  criterion: z.literal("agreed-payment-v1"), threshold: z.number().nonnegative(),
  order_total: z.number().nonnegative(), quoted_total: z.number().nonnegative().nullable(),
  amount_paid: z.number().positive(), conversion_value: z.number().positive(), currency: z.literal("COP"),
}).strict().refine((value) => value.amount_paid === value.conversion_value && value.amount_paid >= value.threshold && value.threshold <= value.order_total);

/** Pure mapping from immutable conversion evidence; delivery is server-only. */
export function metaPurchase(eventId: string, input: unknown) {
  const evidence = ConversionEvidenceSchema.parse(input);
  return { name: "Purchase" as const, event_id: z.uuid().parse(eventId), value: evidence.conversion_value, currency: evidence.currency };
}
