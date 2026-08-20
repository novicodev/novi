import { describe, it, expect } from "vitest";
import {
  ALLOWED_MIME_TYPES,
  GALLERY_MAX_IMAGES,
  getFileExtension,
  MAX_FILE_SIZE_BYTES,
  validateGalleryUpload,
} from "./upload";

function makeFile(name: string, size: number, type: string): File {
  // File constructor available in node 20+ (undici)
  const buf = new Uint8Array(size);
  return new File([buf], name, { type });
}

describe("storage upload validation", () => {
  it("constants", () => {
    expect(GALLERY_MAX_IMAGES).toBe(12);
    expect(MAX_FILE_SIZE_BYTES).toBe(5 * 1024 * 1024);
    expect(ALLOWED_MIME_TYPES).toContain("image/jpeg");
  });

  it("validateGalleryUpload fails when gallery full", () => {
    const file = makeFile("a.jpg", 100, "image/jpeg");
    expect(validateGalleryUpload(12, file)).toEqual({
      valid: false,
      reason: "GALLERY_FULL",
    });
  });

  it("validateGalleryUpload fails when file too large", () => {
    const file = makeFile("big.jpg", MAX_FILE_SIZE_BYTES + 1, "image/jpeg");
    expect(validateGalleryUpload(0, file)).toEqual({
      valid: false,
      reason: "FILE_TOO_LARGE",
    });
  });

  it("validateGalleryUpload fails on invalid MIME", () => {
    const file = makeFile("doc.pdf", 100, "application/pdf");
    expect(validateGalleryUpload(0, file)).toEqual({
      valid: false,
      reason: "INVALID_MIME_TYPE",
    });
  });

  it("validateGalleryUpload passes for valid", () => {
    const file = makeFile("ok.webp", 1024, "image/webp");
    expect(validateGalleryUpload(0, file)).toEqual({ valid: true });
  });

  it("getFileExtension sanitizes", () => {
    expect(getFileExtension("photo.JPG")).toBe("jpg");
    expect(getFileExtension("noext")).toBe("jpg");
    expect(getFileExtension("a.b.c.png")).toBe("png");
    expect(getFileExtension("evil.jpg%00")).toBe("jpg00");
  });
});
