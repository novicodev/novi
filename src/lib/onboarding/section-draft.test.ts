import { afterEach, describe, expect, it, vi } from "vitest";
import { readDrafts, tidyAnswer, writeDrafts } from "./section-draft";

afterEach(() => { vi.unstubAllGlobals(); });

describe("unsaved answers", () => {
  it("come back for the same revision and are dropped once the server moved on", () => {
    writeDrafts("a", 3, { "xv-content": { xvWelcome: "Te espero" } });
    expect(readDrafts("a", 3)).toEqual({ "xv-content": { xvWelcome: "Te espero" } });
    expect(readDrafts("a", 4)).toEqual({});
    writeDrafts("a", 3, {});
    expect(readDrafts("a", 3)).toEqual({});
  });
  it("survive a reload and ignore a damaged copy", () => {
    const saved = new Map<string, string>([["novi:borrador:b", JSON.stringify({ revision: 1, sections: { s: { name: "Ana", junk: { a: 1 } } } })], ["novi:borrador:c", "{"]]);
    vi.stubGlobal("localStorage", { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => saved.set(key, value), removeItem: (key: string) => saved.delete(key) });
    expect(readDrafts("b", 1)).toEqual({ s: { name: "Ana" } });
    expect(readDrafts("c", 1)).toEqual({});
  });
  it("still go back when the browser blocks storage", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); }, removeItem: () => { throw new Error("blocked"); } });
    writeDrafts("d", 1, { s: { name: "Ana" } });
    expect(readDrafts("d", 1)).toEqual({ s: { name: "Ana" } });
  });
});

describe("tidyAnswer", () => {
  it("completes phones and map links, and leaves everything else as written", () => {
    expect(tidyAnswer({ id: "p", label: "", control: "phone" }, "3001234567")).toBe("+57 300 123 4567");
    expect(tidyAnswer({ id: "p", label: "", control: "phone" }, "12")).toBe("12");
    expect(tidyAnswer({ id: "m", label: "", control: "maps" }, "Salón https://maps.app.goo.gl/AbC")).toBe("https://maps.app.goo.gl/AbC");
    expect(tidyAnswer({ id: "t", label: "", control: "text" }, "3001234567")).toBe("3001234567");
  });
});
