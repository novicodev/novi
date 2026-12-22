import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/authorization";
import { InvitationRuntime } from "@/invitations/runtime/InvitationRuntime";
import { loadDraftPreview } from "@/invitations/production/loadDraftPreview";

export const dynamic = "force-dynamic";

/**
 * Draft preview framed by the Diseño tab (#377). It lives outside `(admin)` so
 * the frame has no admin chrome, and renders only the revision named in the
 * URL: the tab's Publicar button can never point at a draft it did not show.
 */
export default async function EmbeddedRuntimePreviewPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ revision?: string | string[] }>;
}) {
  if (!(await requireAdmin())) notFound();
  const { id } = await params;
  const { revision } = await searchParams;
  const preview = await loadDraftPreview(id);
  if (!preview || String(preview.revision) !== revision) {
    return (
      <p role="alert" className="p-6 text-center text-sm">
        {preview
          ? "El borrador cambió desde que abriste esta página. Recárgala para ver la versión actual."
          : "No pudimos mostrar la vista previa. Guarda el borrador de nuevo."}
      </p>
    );
  }
  return <InvitationRuntime data={preview.data} />;
}
