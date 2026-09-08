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
export const PaymentMethodSchema = z.enum(["nequi", "daviplata", "bancolombia", "cash", "other"]);
export const PaymentSourceSchema = z.enum(["manual", "gateway"]);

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
