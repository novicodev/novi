import { describe, it, expect } from "vitest";
import { makeRunId, eventTitle } from "../../e2e/helpers/naming";

const RUN_ID_PATTERN = /^[0-9a-z]+-[0-9a-z]+$/;

describe("makeRunId (D9 slug isolation)", () => {
  it("encodes the timestamp in base36 with a random suffix", () => {
    // 1000ms epoch → base36 "rs"
    expect(makeRunId(1000, "abcd")).toBe("rs-abcd");
    // A later timestamp yields a different run id (re-runs never collide)
    expect(makeRunId(1001, "abcd")).toBe("rt-abcd");
    expect(makeRunId(1001, "abcd")).not.toBe(makeRunId(1000, "abcd"));
  });

  it("stays unique for parallel files starting in the same millisecond", () => {
    // Same timestamp, different random salt — two workers cannot collide.
    expect(makeRunId(1000, "abcd")).not.toBe(makeRunId(1000, "wxyz"));
  });

  it("always produces the documented shape", () => {
    expect(RUN_ID_PATTERN.test(makeRunId())).toBe(true);
  });
});

describe("eventTitle", () => {
  it("builds the E2E-{runId}-{caso} convention", () => {
    expect(eventTitle("rs-abcd", "caso1")).toBe("E2E-rs-abcd-caso1");
  });
});