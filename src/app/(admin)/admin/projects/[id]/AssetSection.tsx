"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteProjectAsset, uploadProjectAsset } from "@/lib/actions/project-assets";
import type { ProjectAssetRow } from "@/lib/actions/project-assets";

/**
 * Admin asset section: list + upload (with server-side MIME/size validation
 * and project-path containment) + delete. Upload reports success/error state.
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
      router.refresh();
    });
  }

  return (
    <div>
      <form onSubmit={handleUpload} className="mt-3 flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Archivo (imagen o PDF, máx 10 MB)
          </label>
          <input
            type="file"
            name="file"
            accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
            aria-label="Subir archivo"
            className="mt-1 block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-zinc-900 file:px-3 file:py-2 file:text-xs file:font-medium file:text-white dark:file:bg-white dark:file:text-zinc-900"
          />
        </div>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900"
        >
          {isPending ? "Subiendo…" : "Subir archivo"}
        </button>
        {error ? <span className="text-xs text-red-600">{error}</span> : null}
        {status ? <span className="text-xs text-emerald-600">{status}</span> : null}
      </form>

      {initialAssets.length === 0 ? (
        <div className="mt-4 rounded-md border border-dashed p-6 text-center">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            No hay archivos para este proyecto. Sube el primero para comenzar.
          </p>
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {initialAssets.map((asset) => (
            <li
              key={asset.id}
              className="flex items-center justify-between gap-3 rounded-md border bg-zinc-50 p-3 text-sm dark:bg-zinc-900 dark:border-zinc-800"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{asset.filename}</p>
                <p className="font-mono text-xs text-zinc-400">{asset.storage_path}</p>
                <p className="text-xs text-zinc-400">
                  {asset.mime_type} · {asset.byte_size} bytes
                </p>
              </div>
              <button
                onClick={() => handleDelete(asset)}
                disabled={isPending}
                className="rounded-md border border-red-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:hover:bg-red-950/30"
              >
                Eliminar
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
