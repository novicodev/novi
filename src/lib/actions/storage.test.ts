import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClient, getUser } = vi.hoisted(() => ({
  createClient: vi.fn(),
  getUser: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient }));

import { uploadGalleryImage } from "./storage";

describe("storage action authorization", () => {
  beforeEach(() => {
    getUser.mockResolvedValue({ data: { user: null }, error: null });
    createClient.mockResolvedValue({ auth: { getUser } });
  });

  it("rejects an anonymous upload before touching storage", async () => {
    const formData = new FormData();
    formData.set("file", new File(["image"], "photo.png", { type: "image/png" }));

    await expect(uploadGalleryImage("event-1", formData)).resolves.toMatchObject({
      success: false,
      code: "UNAUTHORIZED",
    });
  });

  it("rejects a non-admin authenticated upload", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "user-1", app_metadata: {} } }, error: null });
    const formData = new FormData();
    formData.set("file", new File(["image"], "photo.png", { type: "image/png" }));

    await expect(uploadGalleryImage("event-1", formData)).resolves.toMatchObject({
      success: false,
      code: "UNAUTHORIZED",
    });
  });
});
