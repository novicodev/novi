// Url-safe guest invitation tokens (MVP Flujo B).
// Framework-agnostic: the only import is `node:crypto`'s webcrypto (Node 15+
// runtime floor — the Web Crypto API object is not a bare global before
// Node 17.6/18). Bounds mirror the `guests` table CHECK:
// `^[A-Za-z0-9_-]{24,64}$` (migration 20260825000001).

import { webcrypto } from "node:crypto";
import { TOKEN_LENGTH, TOKEN_ALPHABET } from "./token-validation";
export * from "./token-validation";

/** Generates a 24-char url-safe token (~144 bits of entropy). */
export function generateToken(): string {
  const bytes = new Uint8Array(TOKEN_LENGTH);
  webcrypto.getRandomValues(bytes);
  let token = "";
  // 256 % 64 === 0, so `byte % 64` is unbiased (uniform over the alphabet).
  for (const byte of bytes) {
    token += TOKEN_ALPHABET[byte % TOKEN_ALPHABET.length];
  }
  return token;
}
