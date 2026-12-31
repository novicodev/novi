import { getProjectAssetOriginal } from "@/lib/actions/project-assets";
import { getProjectAssetThumbnail } from "@/lib/storage/project-asset-thumbnail";

export const dynamic = "force-dynamic";

/** `?thumb=1` answers a light copy; otherwise redirects to the original. */
export async function GET(request: Request, { params }: { params: Promise<{ projectId: string; assetId: string }> }) {
  const { projectId, assetId } = await params;
  const query = new URL(request.url).searchParams;
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
  const failed = (result: { error: string; code?: string }) =>
    Response.json({ error: result.error }, { status: result.code === "UNAUTHORIZED" ? 403 : result.code === "NOT_FOUND" ? 404 : 503, headers });

  if (query.get("thumb") === "1") {
    const thumbnail = await getProjectAssetThumbnail(projectId, assetId);
    if (!thumbnail.success) return failed(thumbnail);
    // A stored file never changes under the same id, so this browser can keep the copy.
    return new Response(new Uint8Array(thumbnail.data), { headers: { ...headers, "Cache-Control": "private, max-age=604800, immutable", "Content-Type": "image/webp" } });
  }

  const result = await getProjectAssetOriginal(projectId, assetId, query.get("download") === "1");
  if (!result.success) return failed(result);
  return new Response(null, { status: 307, headers: { ...headers, Location: result.data.url } });
}
