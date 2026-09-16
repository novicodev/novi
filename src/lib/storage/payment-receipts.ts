import { createHash } from "crypto";
import { MAX_PROJECT_ASSET_BYTES, MAX_PROJECT_ASSET_FILENAME_LENGTH, sanitizeExtension } from "./project-assets";

export const PAYMENT_RECEIPT_MIME = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

export type PaymentReceiptMime = (typeof PAYMENT_RECEIPT_MIME)[number];

export type PaymentReceiptValidationError =
  | "INVALID_FILE"
  | "FILE_TOO_LARGE"
  | "FILE_NAME_TOO_LONG"
  | "INVALID_MIME_TYPE"
  | "INVALID_EXTENSION"
  | "INVALID_FILE_SIGNATURE";

export type PaymentReceiptValidationResult =
  | { valid: true; mimeType: PaymentReceiptMime; extension: "jpg" | "png" | "webp" | "pdf" }
  | { valid: false; reason: PaymentReceiptValidationError };

const EXTENSIONS: Record<PaymentReceiptMime, readonly string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "application/pdf": ["pdf"],
};

const CANONICAL_EXTENSION: Record<PaymentReceiptMime, "jpg" | "png" | "webp" | "pdf"> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

function hasPrefix(bytes: Uint8Array, prefix: readonly number[]): boolean {
  return bytes.length >= prefix.length && prefix.every((value, index) => bytes[index] === value);
}

function hasReceiptSignature(mimeType: PaymentReceiptMime, bytes: Uint8Array): boolean {
  switch (mimeType) {
    case "image/jpeg":
      return hasPrefix(bytes, [0xff, 0xd8, 0xff]);
    case "image/png":
      return hasPrefix(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/webp":
      return hasPrefix(bytes, [0x52, 0x49, 0x46, 0x46])
        && hasPrefix(bytes.slice(8), [0x57, 0x45, 0x42, 0x50]);
    case "application/pdf":
      return hasPrefix(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d]);
  }
}

/** Validate the browser-declared MIME, filename and real file signature. */
export function validatePaymentReceipt(
  file: { size: number; type: string; name: string },
  bytes: Uint8Array,
): PaymentReceiptValidationResult {
  if (!file || file.size <= 0 || bytes.length === 0) return { valid: false, reason: "INVALID_FILE" };
  if (file.size > MAX_PROJECT_ASSET_BYTES || bytes.length > MAX_PROJECT_ASSET_BYTES) {
    return { valid: false, reason: "FILE_TOO_LARGE" };
  }
  if (file.name.length > MAX_PROJECT_ASSET_FILENAME_LENGTH || file.name.includes("..") || /[\\/]/.test(file.name)) {
    return { valid: false, reason: "INVALID_FILE" };
  }
  if (!PAYMENT_RECEIPT_MIME.includes(file.type as PaymentReceiptMime)) {
    return { valid: false, reason: "INVALID_MIME_TYPE" };
  }

  const mimeType = file.type as PaymentReceiptMime;
  const extension = sanitizeExtension(file.name.split(".").pop() ?? "");
  if (!EXTENSIONS[mimeType].includes(extension)) return { valid: false, reason: "INVALID_EXTENSION" };
  if (!hasReceiptSignature(mimeType, bytes)) return { valid: false, reason: "INVALID_FILE_SIGNATURE" };
  return { valid: true, mimeType, extension: CANONICAL_EXTENSION[mimeType] };
}

/** The action owns this exact path; callers never supply a storage key. */
export function paymentReceiptPath(projectId: string, operationId: string, extension: string): string {
  return `${projectId}/payment-receipts/${operationId}.${sanitizeExtension(extension)}`;
}

export function sha256(value: Uint8Array | string): string {
  return createHash("sha256").update(value).digest("hex");
}
