import { z } from "zod";
import {
  getPortfolioInvitation,
  portfolioInvitationSlugs,
} from "@/lib/portfolio/catalog";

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

export const ServiceRequestSchema = z
  .object({
    contactName: z.string().trim().min(2).max(CONTACT_NAME_MAX).refine(noMarkup, "Texto inválido"),
    contactChannel: z.enum(["whatsapp", "email"]),
    contactValue: z.string().trim().min(3).max(CONTACT_VALUE_MAX).refine(noMarkup, "Texto inválido"),
    eventType: z.enum(["boda", "xv", "cumpleanos", "otro"]),
    eventDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida")
      .refine(validCalendarDate, "Fecha inválida")
      .optional(),
    message: z.string().trim().max(MESSAGE_MAX).refine(noMarkup, "Texto inválido").optional(),
    consent: z.literal(true),
    honeypot: z.string().max(200).optional(),
    idempotencyKey: z.string().regex(IDempotencyKey, "Clave inválida"),
    designSlug: z.enum(portfolioInvitationSlugs).optional(),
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

    const design = value.designSlug
      ? getPortfolioInvitation(value.designSlug)
      : undefined;
    const combinedMessage = [
      design ? `Diseño elegido: ${design.title}` : undefined,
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

export type ServiceRequestInput = z.infer<typeof ServiceRequestSchema>;

export function normalizeServiceRequest(input: ServiceRequestInput): ServiceRequestInput {
  return {
    ...input,
    eventDate: input.eventDate || undefined,
    message: input.message || undefined,
    honeypot: input.honeypot || "",
  };
}
