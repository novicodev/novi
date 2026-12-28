import { describe, expect, it } from "vitest";
import { readableAnswer, summarizeAnswers } from "./answer-summary";
import { productionDefinition } from "./production";

describe("project answer summary", () => {
  it("labels options and false without losing legacy or unknown answers", () => {
    const sections = summarizeAnswers("xv", { hasCeremony: false, dressCode: "formal", historical: "Texto anterior" }, []);
    const rows = sections.flatMap((section) => section.rows);
    expect(rows.find((row) => row.id === "hasCeremony")?.value).toBe("No");
    expect(rows.find((row) => row.id === "dressCode")?.value).toBe("Formal");
    expect(rows.find((row) => row.id === "historical")?.value).toBe("Texto anterior");
  });
  it("marks required applicable questions pending and optional absent questions absent", () => {
    const rows = summarizeAnswers("boda", {}, []).flatMap((section) => section.rows);
    expect(rows.some((row) => row.state === "pending")).toBe(true);
    expect(rows.some((row) => row.state === "absent")).toBe(true);
    expect(rows.find((row) => row.id === "ceremonyName")).toBeUndefined();
  });
  it("preserves a superseded historical answer verbatim", () => {
    const rows = summarizeAnswers("boda", { celebrant: "Ana y Juan" }, []).flatMap((s) => s.rows);
    expect(rows.find((row) => row.id === "celebrant")?.value).toBe("Ana y Juan");
  });
});

describe("current form branches", () => {
  it("only requires ceremony and transport answers when the branch applies", () => {
    const without = summarizeAnswers("xv", { hasReligiousCeremony: "no", hasOrganizedTransport: "no" }, [], "xv-romantico").flatMap((s) => s.rows);
    expect(without.find((row) => row.id === "ceremonyVenue")).toBeUndefined();
    expect(without.find((row) => row.id === "transportMeetingPoint")).toBeUndefined();
    const withTransport = summarizeAnswers("xv", { hasOrganizedTransport: "yes" }, [], "xv-romantico").flatMap((s) => s.rows);
    expect(withTransport.find((row) => row.id === "transportMeetingPoint")?.state).toBe("pending");
  });
  it("preserves recorded answers from an abandoned branch without requesting hidden ones", () => {
    const rows = summarizeAnswers("xv", { hasReligiousCeremony: "no", ceremonyVenue: "Dato registrado" }, []).flatMap((s) => s.rows);
    expect(rows.find((row) => row.id === "ceremonyVenue")?.value).toBe("Dato registrado");
    expect(rows.find((row) => row.id === "ceremonyTime")).toBeUndefined();
  });
  it("reads First Communion without a React release or template", () => {
    const rows = summarizeAnswers("first-communion", { celebrant: "Nombre sintético", celebrationMoments: "ceremony" }, []).flatMap((s) => s.rows);
    expect(rows.find((row) => row.id === "celebrant")?.value).toBe("Nombre sintético");
    expect(rows.find((row) => row.id === "receptionVenue")).toBeUndefined();
  });
});

describe("what the client reads back", () => {
  it("shows color names, a long date and a 12-hour time", () => {
    const fields = new Map(productionDefinition("xv", []).sections.flatMap((section) => section.fields).map((field) => [field.id, field]));
    expect(readableAnswer(fields.get("xvReservedColors")!, "white|gold")).toBe("Blanco, Dorado");
    expect(readableAnswer(fields.get("xvDate")!, "2027-03-20")).toBe("sábado, 20 de marzo de 2027");
    expect(readableAnswer(fields.get("receptionTime")!, "18:30")).toBe("6:30 p. m.");
    expect(readableAnswer(fields.get("receptionVenue")!, "Salón")).toBe("Salón");
  });
});
