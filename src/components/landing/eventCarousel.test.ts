import { describe, expect, it } from "vitest";
import { slideOffset, swipeStep } from "./EventCarousel";

describe("event carousel positions", () => {
  it("wraps around the ring by the shortest side", () => {
    expect([0, 1, 2, 3, 4].map((index) => slideOffset(index, 0, 5))).toEqual([0, 1, 2, -2, -1]);
    expect([0, 1, 2, 3, 4].map((index) => slideOffset(index, 4, 5))).toEqual([1, 2, -2, -1, 0]);
  });

  it("moves one slide per swipe and ignores small or vertical gestures", () => {
    expect(swipeStep(-60, 5)).toBe(1);
    expect(swipeStep(60, 5)).toBe(-1);
    expect(swipeStep(-20, 0)).toBe(0);
    expect(swipeStep(-60, 90)).toBe(0);
  });

  it("works with a single slide", () => {
    expect(slideOffset(0, 0, 1)).toBe(0);
  });
});
