const TOKEN_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";

export function browserToken() {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(24)),
    (byte) => TOKEN_ALPHABET[byte % 64],
  ).join("");
}
