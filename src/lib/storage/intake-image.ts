/** Public uploads must match their declared image type before reaching Storage. */
export function matchesIntakeImageSignature(mime: string, bytes: Uint8Array): boolean {
  const prefix = (values: readonly number[]) => values.every((value, index) => bytes[index] === value);
  const text = (start: number, value: string) => [...value].every((char, index) => bytes[start + index] === char.charCodeAt(0));
  switch (mime) {
    case "image/jpeg": return bytes.length >= 3 && prefix([255, 216, 255]);
    case "image/png": return bytes.length >= 8 && prefix([137, 80, 78, 71, 13, 10, 26, 10]);
    case "image/gif": return bytes.length >= 6 && (text(0, "GIF87a") || text(0, "GIF89a"));
    case "image/webp": return bytes.length >= 12 && text(0, "RIFF") && text(8, "WEBP");
    default: return false;
  }
}
