import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ gate: vi.fn(), read: vi.fn(), access: vi.fn() }));
vi.mock("@/lib/auth/admin-gate", () => ({ requireAdminGate: mocks.gate }));
vi.mock("@/lib/orders/orderReads", () => ({ readOrderEvent: mocks.read, readOrderCommercialAccess: mocks.access }));
import { getProjectClientInformation } from "./project-client-information";

describe("project information read boundary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.gate.mockResolvedValue({ authorized: true });
    mocks.access.mockResolvedValue({ onboardingCapabilities: [], catalogDesignId: null });
  });
  it("denies access before any privileged read", async () => {
    mocks.gate.mockResolvedValue({ authorized: false, code: "UNAUTHORIZED", error: "Denied" });
    expect(await getProjectClientInformation("p1")).toMatchObject({ success: false, code: "UNAUTHORIZED" });
    expect(mocks.read).not.toHaveBeenCalled();
  });
  it("distinguishes a read error from an absent event and unanswered questions", async () => {
    mocks.read.mockResolvedValue({ data: null, error: { message: "offline" } });
    expect(await getProjectClientInformation("p1")).toMatchObject({ success: false, code: "READ_ERROR" });
    mocks.read.mockResolvedValue({ data: null, error: null });
    expect(await getProjectClientInformation("p1")).toEqual({ success: true, data: null });
    mocks.read.mockResolvedValue({ data: { type: "boda", form_answers: {} }, error: null });
    const result = await getProjectClientInformation("p1");
    expect(result.success && result.data?.flatMap((s) => s.rows).some((row) => row.state === "pending")).toBe(true);
  });
  it("reports commercial resolution failure instead of guessing applicable questions", async () => {
    mocks.read.mockResolvedValue({ data: { type: "boda", form_answers: {} }, error: null });
    mocks.access.mockRejectedValueOnce(new Error("unavailable"));
    expect(await getProjectClientInformation("p1")).toMatchObject({ success: false, code: "READ_ERROR" });
  });
});
