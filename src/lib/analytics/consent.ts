import type { Attribution } from "./contracts";
export function withoutAdvertisingIds(value: Attribution | null, consent: boolean): Attribution | null {
  if (!value || consent) return value;
  const copy = { ...value };
  delete copy.fbclid; delete copy._fbc; delete copy._fbp; delete copy.advertising_consent;
  return Object.keys(copy).length ? copy : null;
}
