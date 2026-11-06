import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { prepareAssetUpload, completeAssetUpload, recoverAssetRequest } from "./project-asset-upload-attempt";
const stored = new Map<string, string>();
beforeEach(() => {
  stored.clear();
  vi.stubGlobal("localStorage", { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => stored.set(key, value), removeItem: (key: string) => stored.delete(key) });
});
afterEach(() => vi.unstubAllGlobals());
function form() {
  const data = new FormData(); data.set("token", "private-token-never-persisted"); data.set("purpose", "reference");
  data.set("file", new File(["synthetic"], "private-filename.png", { type: "image/png", lastModified: 1 })); return data;
}
it("reuses the operation after a lost response and a fresh component instance", async () => {
  const first = await prepareAssetUpload(form(), null, "onboarding");
  expect((await prepareAssetUpload(form(), null, "onboarding")).id).toBe(first.id);
  expect([...stored.keys()].join("")).not.toContain("private");
  expect([...stored.values()]).toEqual([first.id]);
  completeAssetUpload(first);
  expect((await prepareAssetUpload(form(), null, "onboarding")).id).not.toBe(first.id);
});
it("keeps project scopes and changed metadata independent", async () => {
  const first = await prepareAssetUpload(form(), null, "project-a");
  expect((await prepareAssetUpload(form(), null, "project-b")).id).not.toBe(first.id);
  const changed = form(); changed.set("purpose", "invitation");
  expect((await prepareAssetUpload(changed, first, "project-a")).id).not.toBe(first.id);
});
it("keeps retry identity in memory when browser persistence is blocked", async () => {
  vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } });
  const first = await prepareAssetUpload(form(), null, "a");
  expect((await prepareAssetUpload(form(), first, "a")).id).toBe(first.id);
});
it("converts transport loss into a visible retryable failure", async () => {
  expect(await recoverAssetRequest(async () => { throw new Error("reply lost"); })).toMatchObject({ success: false, code: "RECOVERY_REQUIRED" });
});
