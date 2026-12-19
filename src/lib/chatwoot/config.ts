export type ChatwootConfig = {
  baseUrl: string;
  accountId: number;
  apiToken: string;
  inboxId: number;
  webhookSecret: string;
};

function positiveInt(value: string | undefined): number | null {
  return value && /^[1-9]\d*$/.test(value) ? Number(value) : null;
}

/** Chatwoot is optional: without every variable the integration stays off. */
export function chatwootConfig(): ChatwootConfig | null {
  const rawUrl = process.env.CHATWOOT_BASE_URL?.trim() ?? "";
  const apiToken = process.env.CHATWOOT_API_TOKEN?.trim() ?? "";
  const webhookSecret = process.env.CHATWOOT_WEBHOOK_SECRET?.trim() ?? "";
  const accountId = positiveInt(process.env.CHATWOOT_ACCOUNT_ID?.trim());
  const inboxId = positiveInt(process.env.CHATWOOT_INBOX_ID?.trim());
  if (!rawUrl || !apiToken || !webhookSecret || !accountId || !inboxId) return null;
  let url: URL;
  try { url = new URL(rawUrl); } catch { return null; }
  if (url.protocol !== "https:") return null;
  return { baseUrl: url.origin + url.pathname.replace(/\/+$/, ""), accountId, apiToken, inboxId, webhookSecret };
}

/** Contact page in the Chatwoot app; it lists every conversation of the contact. */
export function chatwootContactUrl(config: ChatwootConfig, contactId: number): string {
  return `${config.baseUrl}/app/accounts/${config.accountId}/contacts/${contactId}`;
}
