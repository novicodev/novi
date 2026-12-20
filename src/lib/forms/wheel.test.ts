import { describe, expect, it } from "vitest";

import {
  composeIsoDate,
  composeTime,
  daysInMonth,
  formatLongDate,
  formatShortTime,
  minuteOptions,
  parseIsoDate,
  parseTime,
  yearOptions,
} from "./wheel";

describe("wheel date helpers", () => {
  it("knows month lengths, including leap years", () => {
    expect(daysInMonth(2027, 2)).toBe(28);
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2027, 4)).toBe(30);
    expect(daysInMonth(2027, 12)).toBe(31);
  });

  it("parses only real ISO dates", () => {
    expect(parseIsoDate("2027-03-20")).toEqual({ year: 2027, month: 3, day: 20 });
    expect(parseIsoDate("2027-02-30")).toBeNull();
    expect(parseIsoDate("20/03/2027")).toBeNull();
    expect(parseIsoDate("")).toBeNull();
  });

  it("clamps the day when the month gets shorter", () => {
    expect(composeIsoDate(2027, 2, 31)).toBe("2027-02-28");
    expect(composeIsoDate(2028, 2, 31)).toBe("2028-02-29");
    expect(composeIsoDate(2027, 11, 5)).toBe("2027-11-05");
  });

  it("formats a long Spanish date", () => {
    expect(formatLongDate("2027-03-20")).toBe("sábado, 20 de marzo de 2027");
    expect(formatLongDate("")).toBe("");
  });

  it("offers a year range that always includes the saved year", () => {
    expect(yearOptions(2026)).toEqual([2025, 2026, 2027, 2028, 2029, 2030, 2031]);
    expect(yearOptions(2026, 2040)).toContain(2040);
    expect(yearOptions(2026, 2019)[0]).toBe(2019);
  });
});

describe("wheel time helpers", () => {
  it("converts 24h values to the 12h wheel and back", () => {
    expect(parseTime("16:30")).toEqual({ hour: 4, minute: 30, period: "pm" });
    expect(parseTime("00:05")).toEqual({ hour: 12, minute: 5, period: "am" });
    expect(parseTime("12:00")).toEqual({ hour: 12, minute: 0, period: "pm" });
    expect(parseTime("25:00")).toBeNull();
    expect(composeTime(4, 30, "pm")).toBe("16:30");
    expect(composeTime(12, 0, "am")).toBe("00:00");
    expect(composeTime(12, 15, "pm")).toBe("12:15");
  });

  it("uses five-minute steps but keeps an odd saved minute", () => {
    expect(minuteOptions()).toHaveLength(12);
    expect(minuteOptions(17)).toContain(17);
    expect(minuteOptions(17)).toHaveLength(13);
  });

  it("formats a friendly time", () => {
    expect(formatShortTime("16:30")).toBe("4:30 p. m.");
    expect(formatShortTime("09:05")).toBe("9:05 a. m.");
    expect(formatShortTime("")).toBe("");
  });
});
