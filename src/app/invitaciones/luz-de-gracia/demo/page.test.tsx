import { describe, expect, it, vi } from "vitest";
import LuzDeGraciaDemoPage, { metadata } from "./page";
vi.mock("server-only", () => ({}));

describe("Luz de Gracia demo route", () => {
  it("compiles the synthetic release without a commercial request", async () => {
    const view = await LuzDeGraciaDemoPage();
    expect(view).toBeTruthy();
    expect(metadata.title).toBe("Luz de Gracia — Demo de Primera Comunión — Novi");
    expect(metadata.openGraph?.title).toBe(metadata.title);
  });
});
