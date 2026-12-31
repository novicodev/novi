import { z } from "zod";

export const MAX_COP_AMOUNT = 9_999_999_999_999;

export const ProjectIdSchema = z.uuid();

export const ProjectIdsSchema = z.array(ProjectIdSchema).min(1).max(500).superRefine((ids, context) => {
  if (new Set(ids).size !== ids.length) {
    context.addIssue({ code: "custom", message: "Los proyectos no se pueden repetir" });
  }
});

export const PaymentStatusSchema = z.enum(["pending", "confirmed", "rejected", "refunded"]);
export const PaymentTypeSchema = z.enum(["deposit", "balance", "full", "addon", "other"]);
/** What an administrator can pick when registering or correcting a payment by hand. */
export const ManualPaymentMethodSchema = z.enum(["nequi", "daviplata", "bancolombia", "cash", "other"]);
/** Every stored method: a gateway also reports bank transfers and cards. */
export const PaymentMethodSchema = z.enum([...ManualPaymentMethodSchema.options, "pse", "card"]);
export const PaymentSourceSchema = z.enum(["manual", "gateway"]);

const OptionalPaymentText = (max: number) => z.string().trim().max(max).transform((value) => value || null);

/**
 * Client-provided values for a completed manual payment. The file has a
 * separate binary validator because Zod cannot inspect its magic bytes.
 */
export const RegisterManualPaymentSchema = z.object({
  projectId: ProjectIdSchema,
  operationId: z.uuid(),
  amount: z.coerce.number().finite().int().min(1).max(MAX_COP_AMOUNT),
  paymentType: PaymentTypeSchema,
  method: ManualPaymentMethodSchema,
  paidAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value).toISOString()),
  reference: OptionalPaymentText(160),
  notes: OptionalPaymentText(2_000),
}).strict();

export const UpdateManualPaymentSchema = z.object({
  projectId: ProjectIdSchema,
  paymentId: z.uuid(),
  expectedRevision: z.coerce.number().int().nonnegative(),
  amount: z.coerce.number().finite().int().min(1).max(MAX_COP_AMOUNT),
  paymentType: PaymentTypeSchema,
  method: ManualPaymentMethodSchema,
  status: PaymentStatusSchema,
  paidAt: z.union([z.iso.datetime({ offset: true }), z.literal("")])
    .transform((value) => value ? new Date(value).toISOString() : null),
  reference: OptionalPaymentText(160),
  notes: OptionalPaymentText(2_000),
  correctionReason: z.string().trim().min(10).max(500),
}).strict().superRefine((value, context) => {
  if ((value.status === "confirmed" || value.status === "refunded") && !value.paidAt) {
    context.addIssue({ code: "custom", path: ["paidAt"], message: "La fecha es obligatoria para este estado" });
  }
});

export function normalizeCopAmount(value: unknown): number {
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value) || value < 0 || value > MAX_COP_AMOUNT) {
      throw new Error("El importe COP no es un entero seguro válido");
    }
    return value;
  }

  if (typeof value !== "string" || !/^(0|[1-9]\d*)$/.test(value)) {
    throw new Error("El importe COP debe ser un entero no negativo");
  }

  const normalized = Number(value);
  if (!Number.isSafeInteger(normalized) || normalized > MAX_COP_AMOUNT) {
    throw new Error("El importe COP no es seguro");
  }
  return normalized;
}
