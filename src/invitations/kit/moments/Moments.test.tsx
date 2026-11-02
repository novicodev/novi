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
