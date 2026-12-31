import { describe, expect, it } from "vitest";
import { readClock } from "./storyTime";

describe("fairy-tale clock", () => {
  it("reads the confirmed hour in the event time zone", () => {
    expect(readClock("2027-10-17T00:00:00Z", "America/Bogota")).toEqual({ hourAngle: 210, minuteAngle: 2520, phrase: "las siete" });
  });
  it("speaks quarters and halves, and uses the singular for one o'clock", () => {
    expect(readClock("2027-10-16T18:30:00-05:00", "America/Bogota").phrase).toBe("las seis y media");
    expect(readClock("2027-10-16T13:15:00-05:00", "America/Bogota").phrase).toBe("la una y cuarto");
    expect(readClock("2027-10-16T12:00:00-05:00", "America/Bogota")).toEqual({ hourAngle: 0, minuteAngle: 0, phrase: "las doce" });
  });
  it("does not force a phrase onto an irregular minute", () => {
    expect(readClock("2027-10-16T19:20:00-05:00", "America/Bogota")).toEqual({ hourAngle: 220, minuteAngle: 2640, phrase: null });
  });
});
