import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Wordmark } from "./Wordmark";

describe("Wordmark (R5)", () => {
  it("renders the logotype as one named image in the brand color", () => {
    const html = renderToStaticMarkup(<Wordmark />);
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Novi"');
    expect(html).toContain('fill="var(--wine)"');
  });
});
