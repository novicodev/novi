import { describe, expect, it, vi } from "vitest";
import { commitAndAdvance } from "./commit";

describe("commitAndAdvance", () => {
  it("does not advance when persistence fails", async () => {
    const advance = vi.fn();
    const result = await commitAndAdvance({
      value: { summary: "Idea" },
      commit: async () => false,
      advance,
    });

    expect(result).toBe(false);
    expect(advance).not.toHaveBeenCalled();
  });

  it("waits for persistence and advances exactly once when it succeeds", async () => {
    const order: string[] = [];
    const advance = vi.fn(() => order.push("advance"));
    const result = await commitAndAdvance({
      value: { summary: "Idea" },
      commit: async () => {
        order.push("save-start");
        await Promise.resolve();
        order.push("save-finished");
        return true;
      },
      advance,
    });

    expect(result).toBe(true);
    expect(order).toEqual(["save-start", "save-finished", "advance"]);
    expect(advance).toHaveBeenCalledTimes(1);
  });
});
