import { afterEach, expect, it, vi } from "vitest";
import { chatwootConfig, chatwootContactUrl } from "./config";

afterEach(() => vi.unstubAllEnvs());

const full = {
  CHATWOOT_BASE_URL: "https://app.chatwoot.com/",
  CHATWOOT_ACCOUNT_ID: "42",
  CHATWOOT_API_TOKEN: "token",
  CHATWOOT_INBOX_ID: "7",
  CHATWOOT_WEBHOOK_SECRET: "w".repeat(32),
};

it("is disabled unless every variable is present and valid", () => {
  expect(chatwootConfig()).toBeNull();
  for (const missing of Object.keys(full)) {
    vi.unstubAllEnvs();
    for (const [key, value] of Object.entries(full)) vi.stubEnv(key, key === missing ? "" : value);
    expect(chatwootConfig()).toBeNull();
  }
  for (const [key, value] of Object.entries(full)) vi.stubEnv(key, value);
  vi.stubEnv("CHATWOOT_BASE_URL", "http://insecure.example");
  expect(chatwootConfig()).toBeNull();
  vi.stubEnv("CHATWOOT_BASE_URL", full.CHATWOOT_BASE_URL);
  vi.stubEnv("CHATWOOT_ACCOUNT_ID", "abc");
  expect(chatwootConfig()).toBeNull();
});

it("returns a normalized configuration", () => {
  for (const [key, value] of Object.entries(full)) vi.stubEnv(key, value);
  expect(chatwootConfig()).toEqual({
    baseUrl: "https://app.chatwoot.com",
    accountId: 42,
    apiToken: "token",
    inboxId: 7,
    webhookSecret: "w".repeat(32),
  });
});

it("builds the Chatwoot contact page URL", () => {
  expect(chatwootContactUrl({ baseUrl: "https://app.chatwoot.com", accountId: 42, apiToken: "t", inboxId: 7, webhookSecret: "s" }, 9))
    .toBe("https://app.chatwoot.com/app/accounts/42/contacts/9");
});
