"use client";

import { useState, useTransition, useMemo } from "react";
import { useRouter } from "next/navigation";
import { deleteProjectAsset, uploadProjectAsset } from "@/lib/actions/project-assets";
import type { ProjectAssetRow } from "@/lib/actions/project-assets";
import { formatRelative, formatDateEsCO } from "@/lib/human-time";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function groupAssets(assets: ProjectAssetRow[]) {
  const images = assets.filter((a) => a.mime_type.startsWith("image/"));
  const pdfs = assets.filter((a) => a.mime_type === "application/pdf");
  const others = assets.filter((a) => !a.mime_type.startsWith("image/") && a.mime_type !== "application/pdf");
  return { images, pdfs, others };
}

function AssetCard({
  asset,
  onDelete,
  pending,
}: {
  asset: ProjectAssetRow;
  onDelete: (a: ProjectAssetRow) => void;
  pending: boolean;
}) {
  const [confirm, setConfirm] = useState(false);
  const isImage = asset.mime_type.startsWith("image/");
  return (
    <li className="group flex flex-col overflow-hidden rounded-xl border bg-white shadow-sm transition hover:shadow-md dark:bg-zinc-900 dark:border-zinc-800">
      <div className="relative flex h-36 items-center justify-center overflow-hidden bg-zinc-50 dark:bg-zinc-800">
        {isImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`https://via.placeholder.com/320x200?text=${encodeURIComponent(asset.filename.slice(0, 12))}`}
            alt={asset.filename}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex flex-col items-center gap-1 text-zinc-500">
            <span className="text-2xl">📄</span>
            <span className="text-xs font-medium">PDF</span>
          </div>
        )}
        <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-medium text-zinc-700 shadow dark:bg-zinc-900/90 dark:text-zinc-200">
          {isImage ? "Imagen" : asset.mime_type === "application/pdf" ? "PDF" : asset.mime_type}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="truncate text-sm font-medium" title={asset.filename}>
          {asset.filename}
        </p>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {formatBytes(asset.byte_size)} · {formatRelative(asset.created_at)}
        </p>
        <p className="text-xs font-medium">{asset.purpose === "invitation" ? "Autorizado para invitación" : asset.purpose === "reference" ? "Solo referencia" : "Sin clasificar"}</p>
        <p className="truncate font-mono text-[11px] text-zinc-400" title={asset.storage_path}>
          {asset.storage_path}
        </p>
        <p className="text-[11px] text-zinc-400">{formatDateEsCO(asset.created_at)}</p>
        <div className="mt-2">
          {!confirm ? (
            <button
              onClick={() => setConfirm(true)}
              disabled={pending}
              className="w-full rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:hover:bg-red-950/30"
            >
              Eliminar
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setConfirm(false);
                  onDelete(asset);
                }}
                disabled={pending}
                className="flex-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                Confirmar
              </button>
              <button
                onClick={() => setConfirm(false)}
                disabled={pending}
                className="flex-1 rounded-lg border px-3 py-1.5 text-xs dark:border-zinc-700"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

/**
 * Admin asset section: list + upload (with server-side MIME/size validation
 * and project-path containment) + delete. Upload reports success/error state.
 * Improved legibility: grouped grid, big preview, confirm delete, empty CTA.
 */
export function AssetSection({
  projectId,
  initialAssets,
}: {
  projectId: string;
  initialAssets: ProjectAssetRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const { images, pdfs, others } = useMemo(() => groupAssets(initialAssets), [initialAssets]);

  function handleUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const file = fd.get("file") as File | null;
    if (!file || file.size === 0) {
      setError("Selecciona un archivo");
      setStatus(null);
      return;
    }
    setError(null);
    setStatus("Subiendo…");
    startTransition(async () => {
      const result = await uploadProjectAsset(projectId, fd);
      if (!result.success) {
        setError(result.error);
        setStatus(null);
        return;
      }
      setStatus(`Subido: ${result.data.storage_path}`);
      form.reset();
      router.refresh();
    });
  }

  function handleDelete(asset: ProjectAssetRow) {
    setError(null);
    setStatus(null);
    startTransition(async () => {
      const result = await deleteProjectAsset(projectId, asset.id);
      if (!result.success) setError(result.error);
      else setStatus("Archivo eliminado");
      router.refresh();
    });
  }

  return (
    <div>
      <form onSubmit={handleUpload} className="flex flex-wrap items-end gap-3 rounded-xl border bg-zinc-50 p-4 dark:bg-zinc-900 dark:border-zinc-800">
        <div className="min-w-[200px] flex-1">
          <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Archivo (imagen o PDF, máx 10 MB)
          </label>
          <input
            type="file"
            name="file"
            accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
            aria-label="Subir archivo"
            className="mt-1 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-zinc-900 file:px-3 file:py-2 file:text-xs file:font-medium file:text-white dark:file:bg-white dark:file:text-zinc-900"
          />
        </div>
        <select name="purpose" required aria-label="Uso del archivo" className="rounded-lg border bg-white px-3 py-2 text-sm dark:bg-zinc-900">
          <option value="">Selecciona el uso</option>
          <option value="invitation">Usar en la invitación</option>
          <option value="reference">Solo referencia</option>
        </select>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="usageConsent" value="true" /> Confirmo autorización de uso</label>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900"
        >
          {isPending ? "Subiendo…" : "Subir archivo"}
        </button>
        {error ? <span className="w-full text-xs text-red-600">{error}</span> : null}
        {status ? <span className="w-full text-xs text-emerald-600">{status}</span> : null}
      </form>

      {initialAssets.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed p-8 text-center dark:border-zinc-800">
          <p className="text-2xl">📁</p>
          <p className="mt-2 text-sm font-medium">Sin archivos</p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Sin archivos — subidos por cliente vía /start o por vos.
          </p>
          <p className="mt-3 text-xs text-zinc-500">Usa el botón &quot;Subir archivo&quot; arriba para añadir el primero.</p>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {images.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
                Imágenes · {images.length}
              </h3>
              <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {images.map((a) => (
                  <AssetCard key={a.id} asset={a} onDelete={handleDelete} pending={isPending} />
                ))}
              </ul>
            </div>
          )}
          {pdfs.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
                PDFs · {pdfs.length}
              </h3>
              <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {pdfs.map((a) => (
                  <AssetCard key={a.id} asset={a} onDelete={handleDelete} pending={isPending} />
                ))}
              </ul>
            </div>
          )}
          {others.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
                Otros · {others.length}
              </h3>
              <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {others.map((a) => (
                  <AssetCard key={a.id} asset={a} onDelete={handleDelete} pending={isPending} />
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
