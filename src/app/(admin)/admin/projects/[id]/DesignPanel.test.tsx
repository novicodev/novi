import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/invitations/production/actions", () => ({ saveInvitationDraft: vi.fn(), publishInvitationDraft: vi.fn() }));
vi.mock("./ProductionSettings", () => ({ ProductionSettings: () => <div>stub-production-settings</div> }));
vi.mock("./SendToReviewButton", () => ({ SendToReviewButton: () => <div>stub-send-to-review</div> }));

import { DesignPanel, type DesignDraft } from "./DesignPanel";

const render = (draft: DesignDraft | null) => renderToStaticMarkup(
  <DesignPanel projectId="p1" projectStatus="in_progress" assets={[]} capabilities={[]} draft={draft} />,
);

describe("DesignPanel (#377)", () => {
  it("offers no preview or publish before a draft exists", () => {
    const html = render(null);
    expect(html).toContain("Guardar borrador");
    expect(html).not.toContain("<iframe");
    expect(html).not.toContain("Publicar esta versión");
  });

  it("previews and publishes the same revision", () => {
    const html = render({ revision: 7, release: "rosa-ceremonial@1", stale: false, published: false });
    expect(html).toContain('src="/admin/projects/p1/runtime-preview/embed?revision=7"');
    expect(html).toContain("revisión 7");
    expect(html).toContain("Publicar esta versión");
    expect(html).not.toContain("desactualizado");
    expect(html).toMatch(/href="\/admin\/projects\/p1\/runtime-preview"[^>]*target="_blank"|target="_blank"[^>]*href="\/admin\/projects\/p1\/runtime-preview"/);
  });

  it("warns when the draft is stale", () => {
    expect(render({ revision: 8, release: "rosa-ceremonial@1", stale: true, published: true })).toContain("Borrador desactualizado");
  });
});
