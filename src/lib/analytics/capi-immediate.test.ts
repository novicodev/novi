import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ after: vi.fn(), config: vi.fn(), deliver: vi.fn(), client: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: mocks.after }));
vi.mock("./capi", () => ({ capiConfig: mocks.config, deliverCapi: mocks.deliver }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient: mocks.client }));
import { scheduleCapiEvent, scheduleCapiPurchase } from "./capi-immediate";
beforeEach(() => { vi.clearAllMocks(); mocks.config.mockReturnValue({ target: "123:test:TEST123" }); mocks.after.mockImplementation(() => {}); mocks.deliver.mockResolvedValue({ sent: 1 }); });
it("does not wait for Meta before registering post-response work", async () => {
  scheduleCapiEvent("event");
  expect(mocks.deliver).not.toHaveBeenCalled();
  await mocks.after.mock.calls[0][0]();
  expect(mocks.deliver).toHaveBeenCalledWith(mocks.client.mock.results[0].value, { target: "123:test:TEST123" }, fetch, "event");
});
it("leaves persisted evidence recoverable when scheduling or delivery fails", async () => {
  const log = vi.spyOn(console, "warn").mockImplementation(() => {});
  mocks.deliver.mockRejectedValueOnce(new Error("private-token"));
  scheduleCapiEvent("event");
  await expect(mocks.after.mock.calls[0][0]()).resolves.toBeUndefined();
  mocks.after.mockImplementationOnce(() => { throw new Error("context"); });
  expect(() => scheduleCapiEvent("event")).not.toThrow();
  expect(log.mock.calls.flat().join()).not.toContain("private-token"); log.mockRestore();
});
it("does nothing when disabled or without a persisted event", () => {
  scheduleCapiEvent(undefined); mocks.config.mockReturnValue(null); scheduleCapiEvent("event");
  expect(mocks.after).not.toHaveBeenCalled();
});

it("sends only an already frozen conversion after payment success", async () => {
  const single = vi.fn().mockResolvedValueOnce({ data: { order_id: "order" }, error: null }).mockResolvedValueOnce({ data: { analytics_conversion: { event_id: "purchase" } }, error: null });
  const db = { from: vi.fn(() => ({ select: vi.fn(() => ({ eq: vi.fn(() => ({ single })) })) })) };
  mocks.client.mockReturnValue(db);
  scheduleCapiPurchase("project"); expect(mocks.deliver).not.toHaveBeenCalled();
  await mocks.after.mock.calls[0][0]();
  expect(mocks.deliver).toHaveBeenCalledWith(db, { target: "123:test:TEST123" }, fetch, "purchase");
});
it("never synthesizes Purchase for an unconverted order", async () => {
  const single = vi.fn().mockResolvedValueOnce({ data: { order_id: "order" }, error: null }).mockResolvedValueOnce({ data: { analytics_conversion: null }, error: null });
  mocks.client.mockReturnValue({ from: () => ({ select: () => ({ eq: () => ({ single }) }) }) });
  scheduleCapiPurchase("project"); await mocks.after.mock.calls[0][0]();
  expect(mocks.deliver).not.toHaveBeenCalled();
});
