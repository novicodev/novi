import { beforeEach, describe, expect, it, vi } from "vitest";
import { useWizardStore } from "@/stores/wizardStore";
import { restoreDraft } from "@/lib/onboarding/wizard";

const PRISTINE = {
  eventType: null,
  customer: { name: "", email: "", phone: "" },
  packageId: null,
  templateId: null,
  answers: {},
  route: null,
  visitedNodeIds: [],
  discardedFieldIds: [],
  briefAnswers: {},
  briefDefinitionId: null as string | null,
  briefDefinitionVersion: null as number | null,
  stagedAssets: [] as Array<{ id: string; name: string; size: number; type: string; objectUrl: string }>,
};

beforeEach(() => {
  useWizardStore.setState({ ...PRISTINE } as never);
  vi.restoreAllMocks();
});

describe("wizardStore — brief draft (PR2 task 1.2)", () => {
  it("holds brief answers and merges without clobbering event answers", () => {
    useWizardStore.getState().setBriefAnswers({ title: "Mi proyecto", visualPreferences: ["minimalista"] } as unknown as Record<string, unknown>);
    useWizardStore.getState().setSectionAnswers({ date: "2030-06-15" });
    expect(useWizardStore.getState().briefAnswers).toEqual({ title: "Mi proyecto", visualPreferences: ["minimalista"] });
    expect(useWizardStore.getState().answers).toEqual({ date: "2030-06-15" });
    // merge brief again
    useWizardStore.getState().setBriefAnswers({ palette: ["#ffffff"] } as unknown as Record<string, unknown>);
    expect(useWizardStore.getState().briefAnswers).toEqual({
      title: "Mi proyecto",
      visualPreferences: ["minimalista"],
      palette: ["#ffffff"],
    });
  });

  it("back navigation preserves brief values and staged asset metadata", () => {
    useWizardStore.getState().setBriefAnswers({ title: "T", summary: "S" } as unknown as Record<string, unknown>);
    useWizardStore.getState().addStagedAssets([{ id: "a1", name: "foto.jpg", size: 1000, type: "image/jpeg", objectUrl: "blob:a1" }]);
    // simulate back-nav (still have values)
    expect(useWizardStore.getState().briefAnswers).toEqual({ title: "T", summary: "S" });
    expect(useWizardStore.getState().stagedAssets).toHaveLength(1);
  });
});

describe("wizardStore — staged assets (PR2 task 1.2)", () => {
  it("adds staged assets in-memory and limits handled by caller", () => {
    useWizardStore.getState().addStagedAssets([
      { id: "a1", name: "a.jpg", size: 500, type: "image/jpeg", objectUrl: "blob:a1" },
      { id: "a2", name: "b.png", size: 700, type: "image/png", objectUrl: "blob:a2" },
    ]);
    expect(useWizardStore.getState().stagedAssets).toHaveLength(2);
  });

  it("removes an asset and revokes its Object URL", () => {
    const revoke = vi.fn();
    (globalThis as unknown as { URL: { revokeObjectURL: typeof URL.revokeObjectURL } }).URL = { revokeObjectURL: revoke } as unknown as typeof URL;
    useWizardStore.getState().addStagedAssets([{ id: "a1", name: "a.jpg", size: 100, type: "image/jpeg", objectUrl: "blob:a1" }]);
    useWizardStore.getState().removeStagedAsset("a1");
    expect(useWizardStore.getState().stagedAssets).toHaveLength(0);
    expect(revoke).toHaveBeenCalledWith("blob:a1");
  });

  it("reset revokes all Object URLs and clears brief + assets", () => {
    const revoke = vi.fn();
    (globalThis as unknown as { URL: { revokeObjectURL: typeof URL.revokeObjectURL } }).URL = { revokeObjectURL: revoke } as unknown as typeof URL;
    useWizardStore.getState().setBriefAnswers({ title: "T" } as unknown as Record<string, unknown>);
    useWizardStore.getState().addStagedAssets([
      { id: "a1", name: "a.jpg", size: 100, type: "image/jpeg", objectUrl: "blob:a1" },
      { id: "a2", name: "b.jpg", size: 100, type: "image/jpeg", objectUrl: "blob:a2" },
    ]);
    useWizardStore.getState().reset();
    expect(useWizardStore.getState().briefAnswers).toEqual({});
    expect(useWizardStore.getState().stagedAssets).toEqual([]);
    expect(revoke).toHaveBeenCalledTimes(2);
  });

  it("restores draft with brief but strips staged binary truth (localStorage safety)", () => {
    const snapshot = {
      eventType: "boda" as const,
      customer: { name: "Ana", email: "", phone: "" },
      packageId: null,
      templateId: null,
      answers: { date: "2030-06-15" },
      briefAnswers: { title: "T", summary: "S" },
      briefDefinitionId: "brief-v2",
      briefDefinitionVersion: 2,
      stagedAssets: [{ id: "a1", name: "a.jpg", size: 100, type: "image/jpeg", objectUrl: "blob:a1" }],
      definitionId: "event-form",
      definitionVersion: 1,
    };
    // restore parses defensive; stagedAssets with objectUrl should be stripped
    const parsed = restoreDraft(JSON.stringify(snapshot) as string);
    // brief should survive
    expect(parsed?.briefAnswers).toEqual({ title: "T", summary: "S" });
    // stagedAssets binaries must NOT be treated as persisted truth — store restore drops objectUrl or entire array
    useWizardStore.getState().restore(snapshot as never);
    expect(useWizardStore.getState().stagedAssets).toEqual([]);
    expect(useWizardStore.getState().briefAnswers).toEqual({ title: "T", summary: "S" });
  });

  it("localStorage checkpoint is best-effort and ignores staged binaries", () => {
    // node env has no window — stub it for this check
    const g = globalThis as unknown as { window?: unknown };
    const prevWindow = g.window;
    const setItem = vi.fn(() => { throw new Error("quota exceeded"); });
    g.window = {
      localStorage: { setItem, getItem: vi.fn(), removeItem: vi.fn() },
      setTimeout: (fn: () => void) => { fn(); return 1 as unknown as number; },
      clearTimeout: vi.fn(),
    } as unknown as Window;
    // checkpoint should not throw even when localStorage quota exceeded
    useWizardStore.getState().addStagedAssets([{ id: "a1", name: "a.jpg", size: 100, type: "image/jpeg", objectUrl: "blob:a1" }]);
    expect(() => useWizardStore.getState().checkpoint("event-form", 1)).not.toThrow();
    // restore
    if (prevWindow === undefined) delete (g as Record<string, unknown>).window;
    else g.window = prevWindow;
  });
});
