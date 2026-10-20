import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SectionScreen } from "./SectionScreen";
import { wizardDefinition } from "@/lib/onboarding/wizard";
import { productionDefinition } from "@/lib/onboarding/production";

describe("production transport capture", () => {
  it("renders transport alongside reception when the confirmed template supports it", () => {
    const render = (design: string) => renderToStaticMarkup(<SectionScreen sectionId="xv-celebration" eventType="xv" capabilities={[]} initialAnswers={{ hasReligiousCeremony: "no", hasOrganizedTransport: "yes" }} initialCustomer={{ name: "", email: "", phone: "" }} onCommit={() => {}} onCustomer={() => {}} onNext={() => {}} onBack={() => {}} definition={productionDefinition("xv", [], design)} />);
    const html = render("xv-romantico");
    expect(html).toContain("receptionVenue");
    expect(html).toContain("transportMeetingPoint");
    expect(html).toContain("transportDepartureTime");
    expect(render("rosa-ceremonial")).not.toContain("transportMeetingPoint");
  });
  it("never renders the branch in legacy even when historical answers contain transport", () => {
    const html = renderToStaticMarkup(<SectionScreen sectionId="xv-celebration" eventType="xv" capabilities={[]} initialAnswers={{ hasReligiousCeremony: "no", hasOrganizedTransport: "yes", transportMeetingPoint: "Dato histórico" }} initialCustomer={{ name: "", email: "", phone: "" }} onCommit={() => {}} onCustomer={() => {}} onNext={() => {}} onBack={() => {}} definition={wizardDefinition("xv", [])} />);
    expect(html).toContain("receptionVenue");
    expect(html).not.toContain("hasOrganizedTransport");
    expect(html).not.toContain("transportMeetingPoint");
  });

});
