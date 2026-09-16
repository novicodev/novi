import { describe, expect, it } from "vitest";
import { paymentReceiptPath, validatePaymentReceipt } from "./payment-receipts";

const signatures = {
  "image/jpeg": [0xff, 0xd8, 0xff, 0xdb],
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  "image/webp": [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50],
  "application/pdf": [0x25, 0x50, 0x44, 0x46, 0x2d],
} as const;

describe("payment receipts", () => {
  it.each([
    ["image/jpeg", "receipt.JPEG"],
    ["image/png", "receipt.png"],
    ["image/webp", "receipt.webp"],
    ["application/pdf", "receipt.pdf"],
  ] as const)("accepts a genuine %s receipt", (type, name) => {
    const bytes = new Uint8Array(signatures[type]);
    expect(validatePaymentReceipt({ size: bytes.length, type, name }, bytes)).toMatchObject({ valid: true });
  });

  it("rejects a forged MIME/signature pair and GIFs", () => {
    expect(validatePaymentReceipt({ size: 4, type: "image/jpeg", name: "receipt.jpg" }, new Uint8Array([1, 2, 3, 4]))).toEqual({ valid: false, reason: "INVALID_FILE_SIGNATURE" });
    expect(validatePaymentReceipt({ size: 4, type: "image/gif", name: "receipt.gif" }, new Uint8Array([1, 2, 3, 4]))).toEqual({ valid: false, reason: "INVALID_MIME_TYPE" });
  });

  it("requires the extension to agree with the MIME and builds a contained path", () => {
    const bytes = new Uint8Array(signatures["application/pdf"]);
    expect(validatePaymentReceipt({ size: bytes.length, type: "application/pdf", name: "receipt.png" }, bytes)).toEqual({ valid: false, reason: "INVALID_EXTENSION" });
    expect(paymentReceiptPath("project-1", "operation-1", "PDF")).toBe("project-1/payment-receipts/operation-1.pdf");
  });
});
