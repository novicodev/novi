import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const { requireAdmin, loadDraftPreview } = vi.hoisted(() => ({ requireAdmin: vi.fn(), loadDraftPreview: vi.fn() }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NOT_FOUND"); } }));
vi.mock("@/lib/auth/authorization", () => ({ requireAdmin }));
vi.mock("@/invitations/production/loadDraftPreview", () => ({ loadDraftPreview }));
vi.mock("@/invitations/runtime/InvitationRuntime", () => ({ InvitationRuntime: () => <main>stub-invitation</main> }));

import EmbeddedRuntimePreviewPage from "./page";

const render = async (revision?: string) => renderToStaticMarkup(await EmbeddedRuntimePreviewPage({
  params: Promise.resolve({ id: "p1" }),
  searchParams: Promise.resolve({ revision }),
}));

describe("embedded draft preview (#377)", () => {
  beforeEach(() => {
    requireAdmin.mockReset().mockResolvedValue(true);
    loadDraftPreview.mockReset().mockResolvedValue({ revision: 7, data: {} });
  });

  it("is not found for visitors who are not admins, without reading the draft", async () => {
    requireAdmin.mockResolvedValue(false);
    await expect(render("7")).rejects.toThrow("NOT_FOUND");
    expect(loadDraftPreview).not.toHaveBeenCalled();
  });

  it("renders the draft only for the requested revision", async () => {
    expect(await render("7")).toContain("stub-invitation");
    for (const other of ["6", undefined]) {
      const html = await render(other);
      expect(html).not.toContain("stub-invitation");
      expect(html).toContain("El borrador cambió");
    }
  });

  it("explains when the draft cannot be rendered", async () => {
    loadDraftPreview.mockResolvedValue(null);
    expect(await render("7")).toContain("No pudimos mostrar la vista previa");
  });
});
