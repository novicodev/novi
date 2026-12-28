/** Colombian mobile numbers, the only ones completed when the country code is missing. */
const COLOMBIAN_MOBILE = /^3(?:0[0-5]|[12]\d|33|5[01])\d{7}$/;

/**
 * A number that WhatsApp can open, always with its country code. "300 123 4567",
 * "57 300…" and "0057 300…" become "+57 300 123 4567"; a number that already
 * starts with "+" stays as it was written. Anything else is ambiguous: null.
 */
export function completePhone(value: string): string | null {
  const text = value.trim().replaceAll(".", " ");
  if (!/^\+?[()\d\s-]+$/.test(text)) return null;
  const digits = text.replace(/\D/g, "");
  if (text.startsWith("+")) {
    const valid = digits.startsWith("57") ? digits.length === 12 : digits.length >= 8 && digits.length <= 15;
    return valid ? text : null;
  }
  const mobile = digits.replace(/^(?:00)?57(?=\d{10}$)/, "");
  return COLOMBIAN_MOBILE.test(mobile) ? `+57 ${mobile.slice(0, 3)} ${mobile.slice(3, 6)} ${mobile.slice(6)}` : null;
}
