import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, expectTypeOf, it } from "vitest";
import { Hero, type HeroProps } from "./Hero";

const content = { protagonist: "María Alejandra de los Ángeles", dateLabel: "16 de octubre de 2027", kicker: "Mis XV", continuation: { href: "#invitation" as const, label: "Ver invitación" } };
const classes = { root: "hero", copy: "copy", kicker: "kicker", longName: "long", date: "date", continuation: "link", splitPortrait: "split", portrait: "portrait" };
const portrait = { src: "/portrait.webp", alt: "Retrato sintético", focalPoint: "top" as const };

describe("shared structural Hero", () => {
  it("shares semantic content and continuation while omitting optional content atomically", () => {
    const html = renderToStaticMarkup(<Hero variant="centered-artwork" content={content} headingId="title" classes={classes} />);
    expect(html).toContain('aria-labelledby="title"');
    expect(html).toContain('<h1 id="title" class="long">');
    expect(html).toContain('href="#invitation"');
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<p></p>");
  });
  it("renders a portrait before copy with validated focus and leaves decoration to the template", () => {
    const html = renderToStaticMarkup(<Hero variant="split-portrait" portrait={portrait} content={{ ...content, eyebrow: "Una noche para recordar" }} headingId="title" classes={classes} decoration={<span aria-hidden="true">✦</span>} />);
    expect(html.indexOf('class="portrait"')).toBeLessThan(html.indexOf('class="copy"'));
    expect(html).toContain('object-position:top');
    expect(html).toContain('alt="Retrato sintético"');
    expect(html).toContain("Una noche para recordar");
    expectTypeOf<Extract<HeroProps, { variant: "split-portrait" }> extends { portrait: object } ? true : false>().toEqualTypeOf<true>();
  });
  it("rejects malformed variants, missing portraits and unsupported focal points at runtime", () => {
    const props = { content, classes, headingId: "title" };
    expect(() => renderToStaticMarkup(<Hero {...props} variant={"unknown" as never} />)).toThrow();
    expect(() => renderToStaticMarkup(<Hero {...props} variant="split-portrait" portrait={undefined as never} />)).toThrow(/portrait/i);
    expect(() => renderToStaticMarkup(<Hero {...props} variant="split-portrait" portrait={{ ...portrait, focalPoint: "10px" as never }} />)).toThrow();
  });
});
