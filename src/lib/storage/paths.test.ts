import { describe, it, expect } from "vitest";
import {
  galleryPath,
  heroPath,
  INVITATION_ASSETS_BUCKET,
  isValidInvitationAssetPath,
  parseEventId,
  publicAssetUrl,
} from "./paths";

describe("storage paths", () => {
  it("INVITATION_ASSETS_BUCKET is correct", () => {
    expect(INVITATION_ASSETS_BUCKET).toBe("invitation-assets");
  });

  it("galleryPath builds correct key", () => {
    expect(galleryPath("abc-123", "uuid-1", "jpg")).toBe(
      "events/abc-123/gallery/uuid-1.jpg"
    );
    expect(galleryPath("abc-123", "uuid-1", ".JPG")).toBe(
      "events/abc-123/gallery/uuid-1.jpg"
    );
  });

  it("heroPath builds correct key", () => {
    expect(heroPath("abc-123", "uuid-2", "png")).toBe(
      "events/abc-123/hero/uuid-2.png"
    );
  });

  it("parseEventId extracts id", () => {
    expect(parseEventId("events/evt-123/gallery/a.jpg")).toBe("evt-123");
    expect(parseEventId("invalid/path")).toBeNull();
  });

  it("isValidInvitationAssetPath validates", () => {
    expect(
      isValidInvitationAssetPath("events/550e8400-e29b-41d4-a716-446655440000/gallery/550e8400-e29b-41d4-a716-446655440000.jpg")
    ).toBe(true);
    expect(
      isValidInvitationAssetPath("events/abc/gallery/../evil.jpg")
    ).toBe(false);
    expect(isValidInvitationAssetPath("other/path.jpg")).toBe(false);
  });

  it("publicAssetUrl composes when env set", () => {
    const orig = process.env.NEXT_PUBLIC_SUPABASE_URL;
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://xyz.supabase.co";
    expect(publicAssetUrl("events/a/gallery/b.jpg")).toBe(
      "https://xyz.supabase.co/storage/v1/object/public/invitation-assets/events/a/gallery/b.jpg"
    );
    if (orig) process.env.NEXT_PUBLIC_SUPABASE_URL = orig;
    else delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  });

  it("publicAssetUrl falls back when env missing", () => {
    const orig = process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    expect(publicAssetUrl("events/a/gallery/b.jpg")).toBe("events/a/gallery/b.jpg");
    if (orig) process.env.NEXT_PUBLIC_SUPABASE_URL = orig;
  });
});
