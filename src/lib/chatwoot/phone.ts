/**
 * Normalizes phone numbers stored as free text (customers.phone,
 * service_requests.contact_value) to E.164. Ten-digit Colombian mobiles (3xx)
 * and landlines (60x) get +57; anything else must already carry its country code.
 */
export function toE164(raw: string | null | undefined): string | null {
  const value = raw?.trim();
  if (!value || !/^\+?[\d\s().-]+$/.test(value)) return null;
  let digits = value.replace(/\D/g, "");
  if (!value.startsWith("+")) {
    if (digits.startsWith("00")) digits = digits.slice(2);
    else if (digits.length === 10 && /^(3|60)/.test(digits)) digits = `57${digits}`;
    else if (digits.length <= 10) return null;
  }
  return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
}

/** WhatsApp Cloud identifies a contact inside an inbox by the E.164 digits without "+". */
export function whatsappSourceId(e164: string): string {
  return e164.replace(/^\+/, "");
}
