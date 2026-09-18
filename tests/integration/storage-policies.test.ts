import { describe, it, expect, beforeAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { anonClient, adminClient, serviceClient } from "./helpers";

/**
 * R3 storage matrix keyed to the ACTIVE policy names (lock-down migration):
 *   invitation-assets public read
 *   invitation-assets authenticated admin {insert,update,delete}
 * Bucket `invitation-assets` is public. Files are generated as in-memory
 * buffers (D4 — no seeded avatar).
 */
describe("storage: invitation-assets public read", () => {
  let anon: SupabaseClient;
  let admin: SupabaseClient;
  let objectPath: string;

  beforeAll(async () => {
    anon = anonClient();
    admin = await adminClient();
    objectPath = `integration/${Date.now().toString(36)}/hero/mem.png`;
  });

  it("admin uploads an in-memory buffer (insert policy)", async () => {
    const { error } = await admin.storage
      .from("invitation-assets")
      .upload(objectPath, new Uint8Array([137, 80, 78, 71, 1, 2, 3]), {
        contentType: "image/png",
      });
    expect(error).toBeNull();
  });

  it("anonymous can read the uploaded object (public read policy)", async () => {
    const { data, error } = await anon.storage
      .from("invitation-assets")
      .download(objectPath);
    expect(error).toBeNull();
    expect(data).not.toBeNull();
    expect(new Uint8Array(await data!.arrayBuffer())).toHaveLength(7);
  });

  it("anonymous cannot upload (no insert policy for anon)", async () => {
    const { error } = await anon.storage
      .from("invitation-assets")
      .upload(`integration/anon-${Date.now().toString(36)}.png`, new Uint8Array([1]));
    expect(error).not.toBeNull();
    // verify nothing landed
    const { data: listing } = await serviceClient().storage
      .from("invitation-assets")
      .list("integration", { search: "anon-" });
    expect(listing ?? []).toHaveLength(0);
  });

  it("admin can update and delete (update/delete policies)", async () => {
    const { error: updErr } = await admin.storage
      .from("invitation-assets")
      .update(objectPath, new Uint8Array([1, 2, 3, 4]), {
        contentType: "image/png",
      });
    expect(updErr).toBeNull();

    const { error: delErr } = await admin.storage.from("invitation-assets").remove([objectPath]);
    expect(delErr).toBeNull();
    const { data: remaining } = await serviceClient().storage
      .from("invitation-assets")
      .list("integration");
    expect(remaining ?? []).toHaveLength(0);
  });
});

describe("storage: runtime-assets public read", () => {
  const objectPath = `runtime/${crypto.randomUUID()}/${crypto.randomUUID()}.png`;

  it("permits anonymous reads of a published runtime copy", async () => {
    const service = serviceClient();
    const { error: uploadError } = await service.storage
      .from("runtime-assets")
      .upload(objectPath, new Uint8Array([137, 80, 78, 71]), { contentType: "image/png" });
    expect(uploadError).toBeNull();

    try {
      const { data, error } = await anonClient().storage.from("runtime-assets").download(objectPath);
      expect(error).toBeNull();
      expect(data).not.toBeNull();
    } finally {
      await service.storage.from("runtime-assets").remove([objectPath]);
    }
  });

  it("does not permit anonymous writes", async () => {
    const { error } = await anonClient().storage
      .from("runtime-assets")
      .upload(`runtime/${crypto.randomUUID()}/${crypto.randomUUID()}.png`, new Uint8Array([1]));
    expect(error).not.toBeNull();
  });
});
