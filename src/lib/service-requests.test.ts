import { describe, expect, it, vi } from "vitest";

describe("request HMAC configuration", () => {
  it("fails closed when the production secret is missing", async () => {
    vi.stubEnv("SERVICE_REQUEST_HMAC_SECRET", "");
    const { getRequestHmacSecret } = await import("./service-requests");

    expect(() => getRequestHmacSecret()).toThrow("SERVICE_REQUEST_HMAC_SECRET");
  });

  it("uses the configured secret instead of a predictable fallback", async () => {
    vi.stubEnv("SERVICE_REQUEST_HMAC_SECRET", "configured-secret");
    const { hashRequestValue } = await import("./service-requests");

    expect(hashRequestValue("same-key")).toBe(
      "360b5770474c3d7bd2808a0a6dfbfb9412e2f471d104912d5c925a27c2b77954",
    );
  });
});
