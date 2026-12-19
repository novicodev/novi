import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/actions/project-brief", () => ({ sendProjectToReview: vi.fn() }));

import { SendToReviewButton } from "./SendToReviewButton";

describe("SendToReviewButton", () => {
  it.each(["ready", "in_progress"])("is offered while the project is in diseño (%s)", (status) => {
    expect(renderToStaticMarkup(<SendToReviewButton projectId="p" projectStatus={status} />)).toContain("Enviar a revisión");
  });

  it.each(["draft", "review", "approved"])("is not offered from %s, so the UI never moves the status backward", (status) => {
    expect(renderToStaticMarkup(<SendToReviewButton projectId="p" projectStatus={status} />)).toBe("");
  });
});
