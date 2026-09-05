import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildPublishableConfig } from "../helpers/invitation-fixtures";
import { buildCatalinaRuntimeData } from "../helpers/runtime-fixtures";
import { anonClient, serviceClient, uniqueSlug } from "./helpers";

describe("Invitation Runtime publication boundary", () => {
  const publishedSlug = uniqueSlug("runtime-published");
  const draftSlug = uniqueSlug("runtime-draft");
  const published = buildCatalinaRuntimeData(publishedSlug);
  const draft = {
    ...published,
    content: {
      ...published.content,
      hero: {
        ...published.content.hero,
        protagonist: "BORRADOR PRIVADO",
      },
    },
  };

  beforeAll(async () => {
    const publishedConfig = buildPublishableConfig("Runtime publicado", {
      event: { slug: publishedSlug },
    });
    const draftConfig = buildPublishableConfig("Runtime borrador", {
      event: { slug: draftSlug },
    });
    const { error } = await serviceClient().from("events").insert([
      {
        slug: publishedSlug,
        name: publishedConfig.event.name,
        type: "xv",
        template: "basic-event-v1",
        status: "published",
        draft_config: publishedConfig,
        published_config: publishedConfig,
        runtime_draft: draft,
        published_runtime: published,
      },
      {
        slug: draftSlug,
        name: draftConfig.event.name,
        type: "xv",
        template: "basic-event-v1",
        status: "draft",
        draft_config: draftConfig,
        runtime_draft: buildCatalinaRuntimeData(draftSlug),
      },
    ]);
    if (error) throw new Error(error.message);
  });

  afterAll(async () => {
    await serviceClient().from("events").delete().in("slug", [publishedSlug, draftSlug]);
  });

  it("exposes only the immutable published runtime snapshot", async () => {
    const anon = anonClient();
    const { data, error } = await anon
      .from("published_invitations")
      .select("slug, published_runtime")
      .eq("slug", publishedSlug)
      .single();

    expect(error).toBeNull();
    expect(data?.published_runtime).toEqual(published);
    expect(JSON.stringify(data?.published_runtime)).not.toContain("BORRADOR PRIVADO");
  });

  it("denies anonymous access to runtime_draft", async () => {
    const { data, error } = await anonClient()
      .from("events")
      .select("runtime_draft")
      .eq("slug", publishedSlug)
      .maybeSingle();

    expect(error).not.toBeNull();
    expect((error as { code?: string } | null)?.code).toBe("42501");
    expect(data).toBeNull();
  });

  it("does not expose a draft event through the public runtime view", async () => {
    const { data, error } = await anonClient()
      .from("published_invitations")
      .select("slug")
      .eq("slug", draftSlug)
      .maybeSingle();

    expect(error).toBeNull();
    expect(data).toBeNull();
  });
});
