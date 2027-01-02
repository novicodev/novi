import type { z } from "zod";
import type {
  PaymentMethodSchema,
  PaymentSourceSchema,
  PaymentStatusSchema,
  PaymentTypeSchema,
} from "./schemas";

export type PaymentStatus = z.infer<typeof PaymentStatusSchema>;
export type PaymentType = z.infer<typeof PaymentTypeSchema>;
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;
export type PaymentSource = z.infer<typeof PaymentSourceSchema>;

export interface ProjectPayment {
  id: string;
  projectId: string;
  amount: number;
  paymentType: PaymentType;
  method: PaymentMethod;
  status: PaymentStatus;
  paidAt: string | null;
  reference: string | null;
  notes: string | null;
  source: PaymentSource;
  receiptAssetId: string | null;
  createdByUserId: string | null;
  revision: number;
  createdAt: string;
}

export type PaymentStatusSummary =
  | { paymentStatus: "unpriced"; total: null; balance: null }
  | { paymentStatus: "unpaid" | "partial" | "paid" | "overpaid"; total: number; balance: number };

export type ProjectPaymentSummary = PaymentStatusSummary & {
  currency: "COP";
  paidAmount: number;
  overpayment: number;
  refundedAmount: number;
};

export type PaymentResult<T> =
  | { success: true; data: T }
  | { success: false; error: string; code: "UNAUTHORIZED" | "VALIDATION_ERROR" | "NOT_FOUND" | "DB_ERROR" | "CONFIGURATION_ERROR" | "STORAGE_ERROR" | "CONFLICT" };

/** One time the client went to pay with Wompi. The money itself is a ProjectPayment. */
export interface WompiAttempt {
  id: string;
  amount: number;
  paymentType: "deposit" | "balance" | "full";
  status: "created" | "pending" | "approved" | "declined" | "voided" | "error" | "review";
  transactionId: string | null;
  /** Only when Wompi charged something other than what Novi asked for. */
  reportedAmount: number | null;
  createdAt: string;
}

export interface WompiPanel {
  /** Fictitious money: Novi is running with Wompi's test keys. */
  test: boolean;
  /** 0 = there is no link yet. */
  version: number;
  url: string | null;
  payable: boolean;
  due: number;
  attempts: WompiAttempt[];
  /** False while the owner's legal details are incomplete: clients cannot pay yet. */
  legalReady: boolean;
}
