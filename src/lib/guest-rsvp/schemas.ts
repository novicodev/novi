// Zod schemas for guest RSVP input (MVP Flujo B).
// Framework-agnostic: imports only zod + core types.
// Bounds mirror the `guests` table CHECKs (migration 20260825000001):
// name 1..120, email/phone optional (null or 3..160), status enum.

import { z } from "zod";
import { GUEST_STATUSES, GUEST_TREATMENTS } from "./types";

const GUEST_NAME_MAX = 120;
const GUEST_CONTACT_MAX = 160;
const GUEST_CONTACT_MIN = 3;
const EMAIL_INVALID_MESSAGE = "Email inválido";
const CUPOS_MIN = 1;
const CUPOS_MAX = 999;
const CUPOS_INVALID_MESSAGE = `Cupos inválido: debe ser un entero entre ${CUPOS_MIN} y ${CUPOS_MAX}`;

/** Salutation key `a|d|fam|grupo` (nullable column — null = frontend infers). */
export const GuestTreatmentSchema = z.enum(GUEST_TREATMENTS);

export type GuestTreatmentValue = z.infer<typeof GuestTreatmentSchema>;

export const GuestInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "El nombre es requerido")
    .max(GUEST_NAME_MAX, `El nombre no puede superar los ${GUEST_NAME_MAX} caracteres`),
  email: z
    .string()
    .trim()
    .min(GUEST_CONTACT_MIN, EMAIL_INVALID_MESSAGE)
    .max(GUEST_CONTACT_MAX, EMAIL_INVALID_MESSAGE)
    .refine((value) => z.email().safeParse(value).success, EMAIL_INVALID_MESSAGE)
    .nullable()
    .optional(),
  phone: z
    .string()
    .trim()
    .min(GUEST_CONTACT_MIN, "Teléfono inválido")
    .max(GUEST_CONTACT_MAX, "Teléfono inválido")
    .refine((value) => /\d/.test(value), "Teléfono inválido")
    .nullable()
    .optional(),
  // Seats per guest (migration 20260825000005): integer 1..999, defaults to 1
  // when the line carries no `| cupos` (DB CHECK `cupos between 1 and 999`).
  cupos: z
    .number()
    .int(CUPOS_INVALID_MESSAGE)
    .min(CUPOS_MIN, CUPOS_INVALID_MESSAGE)
    .max(CUPOS_MAX, CUPOS_INVALID_MESSAGE)
    .default(1),
  // Salutation key (migration 20260825000006): `a|d|fam|grupo`, optional.
  // The parser lowercases the third segment BEFORE this enum — the schema
  // only sees already-normalized lowercase values.
  treatment: GuestTreatmentSchema.nullable().optional(),
});

export type GuestInput = z.infer<typeof GuestInputSchema>;

export const GuestStatusSchema = z.enum(GUEST_STATUSES);

export type GuestStatusValue = z.infer<typeof GuestStatusSchema>;
