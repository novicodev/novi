import type { AnswersTree } from "./types";

/** Text a screen reader announces on the invitation. The name never closes the sentence, so it cannot read like a filename. */
export function photoDescription(answers: AnswersTree, intent: "hero" | "gallery", order = 0): string {
  const name = [answers.xvDisplayName, answers.coupleNames, answers.birthdayName, answers.celebrant]
    .find((value): value is string => typeof value === "string" && value.trim() !== "")?.trim().slice(0, 200);
  const place = intent === "hero" ? "foto principal de la invitación" : `foto ${order + 1} de la galería`;
  return name ? `${name} en la ${place}` : place.replace("foto", "Foto");
}

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const PHOTO_TYPE_ERROR = "Ese archivo no es una foto compatible. Usa una en JPG, PNG o WebP.";

const PHOTO_ERRORS: Record<string, string> = {
  ASSET_LIMIT: "Ya tienes 5 fotos, el máximo. Elimina una para subir otra.",
  RATE_LIMITED: "Hubo muchos intentos seguidos. Espera un minuto y reintenta.",
  NOT_FOUND: "Este formulario ya no recibe fotos. Escríbele a Novi para enviarla.",
  RECOVERY_REQUIRED: "Se cortó la conexión mientras subíamos la foto. Revisa tu internet y reintenta.",
  DB_ERROR: "Tuvimos un problema al guardar la foto. No es tu foto ni tu conexión: reintenta en un momento.",
  STORAGE_ERROR: "Tuvimos un problema al guardar la foto. No es tu foto ni tu conexión: reintenta en un momento.",
};

export function photoErrorMessage(result: { error: string; code?: string }): string {
  return PHOTO_ERRORS[result.code ?? ""] ?? result.error;
}
