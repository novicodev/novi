import { describe, expect, it } from "vitest";
import { publicRuntimeAssetUrl, resolvePublishedRuntimeAssets } from "./publicAssets";

describe("published Shared Runtime assets", () => {
  it("derives public runtime-assets URLs without exposing source references", () => {
    const previous = process.env.NEXT_PUBLIC_SUPABASE_URL;
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co/";

    expect(publicRuntimeAssetUrl("runtime/a/b.jpg")).toBe(
      "https://example.supabase.co/storage/v1/object/public/runtime-assets/runtime/a/b.jpg",
    );
    expect(resolvePublishedRuntimeAssets([
      { path: "runtime/a/b.jpg", role: "hero", alt: "Retrato" },
    ])).toEqual([
      { path: "runtime/a/b.jpg", role: "hero", alt: "Retrato", src: "https://example.supabase.co/storage/v1/object/public/runtime-assets/runtime/a/b.jpg" },
    ]);

    if (previous) process.env.NEXT_PUBLIC_SUPABASE_URL = previous;
    else delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  });
});
