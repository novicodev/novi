/**
 * Vercel rejects request bodies over 4.5 MB before our code runs, so Novi's own
 * 10 MB server limit is unreachable there. 4 MB leaves room for the form fields.
 */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

const SHRINKABLE = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIDES = [2560, 2048, 1600];
const TOO_LARGE = "El archivo supera 4 MB. Usa una versión más liviana.";
const UNREADABLE = "No pudimos preparar esta imagen. Prueba con otra foto o una captura.";

async function shrinkImage(file: File): Promise<File | null> {
  const bitmap = await createImageBitmap(file);
  try {
    for (const maxSide of MAX_SIDES) {
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const context = canvas.getContext("2d");
      if (!context) return null;
      // JPEG has no transparency; without this, transparent areas turn black.
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
      if (blob && blob.size <= MAX_UPLOAD_BYTES) {
        // Keeping lastModified lets a retry match the same upload attempt.
        return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg", lastModified: file.lastModified });
      }
    }
    return null;
  } finally {
    bitmap.close();
  }
}

/** Replaces an oversized photo in the form with a lighter copy. Returns the message to show, or null when it can be sent. */
export async function fitUpload(form: FormData, field: string): Promise<string | null> {
  const file = form.get(field);
  if (!(file instanceof File) || file.size <= MAX_UPLOAD_BYTES) return null;
  if (!SHRINKABLE.includes(file.type)) return TOO_LARGE;
  try {
    const smaller = await shrinkImage(file);
    if (!smaller) return UNREADABLE;
    form.set(field, smaller);
    return null;
  } catch {
    return UNREADABLE;
  }
}
