import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Moments, type InvitationMoment } from "./Moments";

const early: InvitationMoment = { id: "a", dateTime: "2027-05-23T10:00:00-05:00", timeLabel: "10:00", title: "First", venue: { name: "Place A" } };
const late: InvitationMoment = { ...early, id: "b", dateTime: "2027-05-23T12:00:00-05:00", title: "Second", venue: { name: "Place B", map: { href: "https://www.google.com/maps/search/?api=1&query=B" } } };
describe("Moments", () => {
  it("orders moments chronologically and renders only available navigation", () => {
    const html = renderToStaticMarkup(<Moments moments={[late, early]} />);
    expect(html.indexOf("First")).toBeLessThan(html.indexOf("Second"));
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain("Cómo llegar a Place B");
  });
  it("renders one semantic moment without empty controls", () => {
    const html = renderToStaticMarkup(<Moments moments={[early]} />);
    expect(html.match(/<li /g)).toHaveLength(1);
    expect(html).not.toContain("<a ");
  });
});

it("preserves independent maps, external link attributes and optional content", () => {
  const first = { ...early, venue: { name: "Place A", map: { href: "https://www.google.com/maps/search/?api=1&query=A" } } };
  const html = renderToStaticMarkup(<Moments moments={[late, first]} />);
  expect(html).toContain('<ol');
  expect(html.match(/<li /g)).toHaveLength(2);
  expect(html).toContain('query=A');
  expect(html).toContain('query=B');
  expect(html).toContain('aria-label="Cómo llegar a Place A"');
  expect(html.match(/target="_blank" rel="noopener noreferrer"/g)).toHaveLength(2);
  expect(html).not.toContain('<p></p>');
});
