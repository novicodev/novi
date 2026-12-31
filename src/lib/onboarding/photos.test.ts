import { describe, expect, it } from "vitest";
import { normalizeProjectAssetIntent } from "@/lib/storage/project-assets";
import type { AnswersTree } from "./types";
import { photoDescription, photoErrorMessage } from "./photos";

const accepted = (approvedAlt: string) => normalizeProjectAssetIntent({
  purpose: "invitation", usageConsentAt: new Date().toISOString(), mimeType: "image/jpeg", assetIntent: "hero", displayOrder: null,
  approvedAlt, approvedCaption: null, focalPoint: null, cropMode: null, audioTitle: null, audioArtist: null,
}).valid;

describe("descripción generada de la foto", () => {
  it("nombra a la persona o la pareja del evento", () => {
    expect(photoDescription({ xvDisplayName: " Ana " }, "hero")).toBe("Ana en la foto principal de la invitación");
    expect(photoDescription({ coupleNames: "Luz y Leo" }, "gallery", 2)).toBe("Luz y Leo en la foto 3 de la galería");
  });
  it.each<AnswersTree>([{}, { xvDisplayName: "  " }, { xvDisplayName: "ana.jpg" }, { celebrant: "A".repeat(900) }])("siempre pasa la validación del servidor: %#", (answers) => {
    expect(accepted(photoDescription(answers, "hero"))).toBe(true);
  });
});

it("explica los errores conocidos y conserva el mensaje de los demás", () => {
  expect(photoErrorMessage({ code: "ASSET_LIMIT", error: "x" })).toContain("5 fotos");
  expect(photoErrorMessage({ code: "VALIDATION_ERROR", error: "La foto está vacía." })).toBe("La foto está vacía.");
});
