import { getProjectAssetOriginal } from "@/lib/actions/project-assets";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ projectId: string; assetId: string }> }) {
  const { projectId, assetId } = await params;
  const result = await getProjectAssetOriginal(projectId, assetId, new URL(request.url).searchParams.get("download") === "1");
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
  if (!result.success) return Response.json({ error: result.error }, { status: result.code === "UNAUTHORIZED" ? 403 : result.code === "NOT_FOUND" ? 404 : 503, headers });
  return new Response(null, { status: 307, headers: { ...headers, Location: result.data.url } });
}
