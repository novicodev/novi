/** A lost Server Action response must not turn the next submit into a new upload. */
export type AssetUploadAttempt = { signature: string; id: string; storageKey: string } | null;
export async function prepareAssetUpload(form: FormData, previous: AssetUploadAttempt, scope: string): Promise<Exclude<AssetUploadAttempt, null>> {
  const file = form.get("file");
  if (!(file instanceof File)) throw new Error("Missing file");
  const signature = JSON.stringify([scope, [...form.entries()].filter(([key]) => key !== "operationId").map(([key, value]) => [key,
    typeof value === "string" ? value : [value.name, value.size, value.type, value.lastModified],
  ])]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(signature));
  // Never persist tokens, filenames or form answers in browser storage.
  const storageKey = `novi:asset-upload:${Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
  let stored: string | null = null;
  try { stored = localStorage.getItem(storageKey); } catch { /* Memory fallback when browser storage is unavailable. */ }
  const id = previous?.signature === signature ? previous.id : stored && /^[0-9a-f-]{36}$/i.test(stored) ? stored : crypto.randomUUID();
  try { localStorage.setItem(storageKey, id); } catch { /* The in-memory attempt still protects retries. */ }
  form.set("operationId", id);
  return { signature, id, storageKey };
}
export function completeAssetUpload(attempt: AssetUploadAttempt): void {
  if (attempt) { try { localStorage.removeItem(attempt.storageKey); } catch { /* Browser storage is optional. */ } }
}
type Result<T> = { success: true; data: T } | { success: false; error: string; code?: string };
export async function recoverAssetRequest<T>(request: () => Promise<Result<T>>): Promise<Result<T>> {
  try { return await request(); }
  catch { return { success: false, error: "No pudimos confirmar la operación. Conserva el archivo y reintenta.", code: "RECOVERY_REQUIRED" }; }
}
