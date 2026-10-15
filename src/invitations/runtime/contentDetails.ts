import type { ContentConfig } from "./invitationConfigV1";
import type { SharedRuntimeInvitationData } from "./types";

const dressCodeLabels: Record<NonNullable<ContentConfig["details"]["dressCode"]>["code"], string> = {
  formal: "Formal",
  semi_formal: "Semiformal",
  smart_casual: "Casual elegante",
  unspecified: "Por confirmar",
};

const giftLabels: Record<NonNullable<ContentConfig["details"]["gifts"]>["mode"], string> = {
  none: "Sin regalos",
  cash_envelopes: "Lluvia de sobres",
  transfer: "Transferencia",
  external_registry: "Mesa de regalos externa",
  novi_registry: "Mesa de regalos Novi",
  other: "Otra indicación",
};

const colorLabels: Record<NonNullable<ContentConfig["details"]["reservedColors"]>["tokens"][number], string> = {
  white: "blanco",
  gold: "dorado",
  pink: "rosado",
  black: "negro",
  red: "rojo",
  blue: "azul",
};

export function renderDetails(details: ContentConfig["details"]): SharedRuntimeInvitationData["content"]["details"] {
  const rendered: SharedRuntimeInvitationData["content"]["details"] = [];
  if (details.dressCode) {
    rendered.push({
      kind: "dress-code",
      title: "Código de vestuario",
      body: [dressCodeLabels[details.dressCode.code], details.dressCode.notes].filter(Boolean).join(" · "),
    });
  }
  if (details.reservedColors) {
    rendered.push({
      kind: "note",
      title: "Colores reservados",
      body: [
        ...details.reservedColors.tokens.map((color) => colorLabels[color]),
        details.reservedColors.other,
      ].filter(Boolean).join(", "),
    });
  }
  if (details.gifts) {
    rendered.push({
      kind: "gifts",
      title: "Regalos",
      body: [giftLabels[details.gifts.mode], details.gifts.details].filter(Boolean).join(" · "),
    });
  }
  if (details.note) rendered.push({ kind: "note", title: "Información importante", body: details.note });
  return rendered;
}
