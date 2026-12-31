import { afterEach, describe, expect, it, vi } from "vitest";
import { fitUpload, MAX_UPLOAD_BYTES } from "./fit-upload";

const big = (type: string, name = "foto.png") => new File([new Uint8Array(MAX_UPLOAD_BYTES + 1)], name, { type, lastModified: 123 });
const formWith = (file: File) => { const form = new FormData(); form.set("file", file); return form; };

/** One encoded size per attempt; records the canvas sizes that were tried. */
function stubCanvas(sizes: number[]) {
  const tried: number[][] = [];
  vi.stubGlobal("createImageBitmap", async () => ({ width: 6000, height: 3000, close() {} }));
  vi.stubGlobal("document", { createElement: () => ({
    width: 0, height: 0,
    getContext: () => ({ fillRect() {}, drawImage() {} }),
    toBlob(done: (blob: Blob) => void) { tried.push([this.width, this.height]); done(new Blob([new Uint8Array(sizes.shift()!)])); },
  }) });
  return tried;
}
afterEach(() => vi.unstubAllGlobals());

describe("fitUpload", () => {
  it("leaves files that already fit untouched", async () => {
    const file = new File(["ok"], "recibo.pdf", { type: "application/pdf" });
    const form = formWith(file);
    expect(await fitUpload(form, "file")).toBeNull();
    expect((form.get("file") as File).name).toBe("recibo.pdf");
    expect(await fitUpload(new FormData(), "file")).toBeNull();
  });

  it("replaces a large photo with a lighter JPEG that keeps its identity for retries", async () => {
    const tried = stubCanvas([MAX_UPLOAD_BYTES + 1, 1000]);
    const form = formWith(big("image/png"));
    expect(await fitUpload(form, "file")).toBeNull();
    const sent = form.get("file") as File;
    expect([sent.name, sent.type, sent.size, sent.lastModified]).toEqual(["foto.jpg", "image/jpeg", 1000, 123]);
    expect(tried).toEqual([[2560, 1280], [2048, 1024]]);
  });

  it("explains files that cannot be reduced instead of sending them", async () => {
    expect(await fitUpload(formWith(big("application/pdf")), "file")).toContain("4 MB");
    expect(await fitUpload(formWith(big("image/gif")), "file")).toContain("4 MB");
    vi.stubGlobal("createImageBitmap", async () => { throw new Error("corrupt"); });
    expect(await fitUpload(formWith(big("image/jpeg")), "file")).toContain("No pudimos preparar");
  });
});
