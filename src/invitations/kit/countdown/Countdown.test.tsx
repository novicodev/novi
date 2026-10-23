import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("./useCountdown", () => ({ useCountdown: vi.fn() }));
import { useCountdown } from "./useCountdown";
import { Countdown } from "./Countdown";
const hook = vi.mocked(useCountdown);

describe("release countdown presentations", () => {
  it("preserves classic markup and keeps updates out of live announcements", () => {
    hook.mockReturnValue({ days: 10, hours: 4, minutes: 3, seconds: 2, isExpired: false });
    const html = renderToStaticMarkup(<Countdown target="2027-10-16T19:00:00-05:00" variant="classic" className="local" />);
    expect(html).toContain('class="local"');
    expect(html).toContain('<div><b>10</b><span>días</span></div>');
    expect(html).toContain('aria-live="off"');
    expect(html).not.toMatch(/role="timer"|aria-live="polite"/);
  });
  it("gives days a separate hierarchy and groups the secondary units in editorial", () => {
    hook.mockReturnValue({ days: 1234, hours: 4, minutes: 3, seconds: 2, isExpired: false });
    const html = renderToStaticMarkup(<Countdown target="2030-10-16T19:00:00-05:00" variant="editorial" />);
    expect(html).toContain('data-variant="editorial"');
    expect(html).toContain("1234");
    expect(html).toContain("horas");
    expect(html).toContain("segundos");
  });
  it("omits absent or invalid targets, preserves placeholders and zeros after expiry", () => {
    hook.mockReturnValue(null);
    for (const target of [undefined, null, "", "invalid"]) expect(renderToStaticMarkup(<Countdown target={target} variant="classic" />)).toBe("");
    for (const variant of ["classic", "editorial"] as const) {
      expect(renderToStaticMarkup(<Countdown target="2027-10-16T19:00:00-05:00" variant={variant} />)).toContain("—");
      hook.mockReturnValue({ days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true });
      expect(renderToStaticMarkup(<Countdown target="2020-01-01T00:00:00Z" variant={variant} />)).toContain("00");
      hook.mockReturnValue(null);
    }
  });
  it("rejects unknown presentations instead of silently rendering classic", () => {
    expect(() => renderToStaticMarkup(<Countdown target="2027-01-01" variant={"unknown" as never} />)).toThrow();
  });
});
