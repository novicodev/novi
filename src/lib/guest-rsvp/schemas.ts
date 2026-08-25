// Zod schemas for guest RSVP input (MVP Flujo B).
// Framework-agnostic: imports only zod + core types.
// Bounds mirror the `guests` table CHECKs (migration 20260825000001):
// name 1..120, email/phone optional (null or 3..160), status enum.

import { z } from "zod";
import { GUEST_STATUSES } from "./types";

const GUEST_NAME_MAX = 120;
const GUEST_CONTACT_MAX = 160;
const GUEST_CONTACT_MIN = 3;

export const GuestInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "El nombre es requerido")
    .max(GUEST_NAME_MAX, `El nombre no puede superar los ${GUEST_NAME_MAX} caracteres`),
  email: z
    .string()
    .trim()
    .min(GUEST_CONTACT_MIN, "Email inválido")
    .max(GUEST_CONTACT_MAX, "Email inválido")
    .nullable()
    .optional(),
  phone: z
    .string()
    .trim()
    .min(GUEST_CONTACT_MIN, "Teléfono inválido")
    .max(GUEST_CONTACT_MAX, "Teléfono inválido")
    .nullable()
    .optional(),
});

export type GuestInput = z.infer<typeof GuestInputSchema>;

export const GuestStatusSchema = z.enum(GUEST_STATUSES);

export type GuestStatusValue = z.infer<typeof GuestStatusSchema>;
