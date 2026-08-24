import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClient, getUser } = vi.hoisted(() => ({
  createClient: vi.fn(),
  getUser: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient }));

import { createEvent, publishEvent, updateDraftConfig } from "./events";

const validEvent = { name: "Demo", template: "basic-event-v1", type: "event" };

describe("event actions authorization", () => {
  beforeEach(() => {
    getUser.mockResolvedValue({ data: { user: null }, error: null });
    createClient.mockResolvedValue({ auth: { getUser } });
  });

  it("rejects create before any event query or mutation for an anonymous caller", async () => {
    await expect(createEvent(validEvent)).resolves.toMatchObject({
      success: false,
      code: "UNAUTHORIZED",
    });
  });

  it("rejects update and publish for an authenticated user without admin authorization", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "user-1", app_metadata: {} } }, error: null });

    await expect(updateDraftConfig("event-1", {})).resolves.toMatchObject({
      success: false,
      code: "UNAUTHORIZED",
    });
    await expect(publishEvent("event-1")).resolves.toMatchObject({
      success: false,
      code: "UNAUTHORIZED",
    });
  });
});
