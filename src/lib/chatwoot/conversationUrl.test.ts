import { afterEach, beforeEach, expect, it, vi } from "vitest";
const { createServiceRoleClient, maybeSingle } = vi.hoisted(() => ({ createServiceRoleClient: vi.fn(), maybeSingle: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient }));
import { readConversationUrl } from "./conversationUrl";

const env = { CHATWOOT_BASE_URL: "https://chat.example", CHATWOOT_ACCOUNT_ID: "42", CHATWOOT_API_TOKEN: "tok", CHATWOOT_INBOX_ID: "7", CHATWOOT_WEBHOOK_SECRET: "s".repeat(32) };
beforeEach(() => {
  createServiceRoleClient.mockReturnValue({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }) });
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
});
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });

it("reads nothing while Chatwoot is off", async () => {
  vi.stubEnv("CHATWOOT_API_TOKEN", "");
  expect(await readConversationUrl("p1")).toBeNull();
  expect(createServiceRoleClient).not.toHaveBeenCalled();
});

it("links to the contact once the customer has one", async () => {
  maybeSingle.mockResolvedValueOnce({ data: { customers: { chatwoot_contact_id: 9 } }, error: null });
  expect(await readConversationUrl("p1")).toBe("https://chat.example/app/accounts/42/contacts/9");
  maybeSingle.mockResolvedValueOnce({ data: { customers: { chatwoot_contact_id: null } }, error: null });
  expect(await readConversationUrl("p1")).toBeNull();
  maybeSingle.mockResolvedValueOnce({ data: { customers: null }, error: null });
  expect(await readConversationUrl("p1")).toBeNull();
});

it("never breaks the order page when the migration is missing or the database fails", async () => {
  maybeSingle.mockResolvedValueOnce({ data: null, error: { code: "42703", message: "column customers_1.chatwoot_contact_id does not exist" } });
  expect(await readConversationUrl("p1")).toBeNull();
  maybeSingle.mockRejectedValueOnce(new Error("network"));
  expect(await readConversationUrl("p1")).toBeNull();
});
