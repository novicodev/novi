import { beforeEach, describe, expect, it, vi } from "vitest";

const { createSupabaseClient } = vi.hoisted(() => ({
  createSupabaseClient: vi.fn(),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: createSupabaseClient,
}));

import { createServiceRoleClient } from "./server";

describe("createServiceRoleClient", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_preferred");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "legacy-service-role");
    createSupabaseClient.mockReset();
    createSupabaseClient.mockReturnValue({});
  });

  it("uses the secret key when both server-only keys are configured", () => {
    createServiceRoleClient();

    expect(createSupabaseClient).toHaveBeenCalledWith(
      "https://example.supabase.co",
      "sb_secret_preferred",
      { auth: { autoRefreshToken: false, persistSession: false } },
    );
  });

  it("falls back to the legacy service-role key temporarily", () => {
    vi.stubEnv("SUPABASE_SECRET_KEY", "");

    createServiceRoleClient();

    expect(createSupabaseClient).toHaveBeenCalledWith(
      "https://example.supabase.co",
      "legacy-service-role",
      { auth: { autoRefreshToken: false, persistSession: false } },
    );
  });

  it("fails safely when neither server-only key is configured", () => {
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");

    expect(() => createServiceRoleClient()).toThrow(
      "Supabase server key configuration is required",
    );
    expect(createSupabaseClient).not.toHaveBeenCalled();
  });
});
