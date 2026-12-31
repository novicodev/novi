"use client";

import { useRef, useState, useTransition, useMemo } from "react";
import { useRouter } from "next/navigation";
import { fitUpload } from "@/lib/storage/fit-upload";
import { prepareAssetUpload, completeAssetUpload, recoverAssetRequest, type AssetUploadAttempt } from "@/lib/storage/project-asset-upload-attempt";
import { deleteProjectAsset, updateProjectAssetIntent, uploadProjectAsset } from "@/lib/actions/project-assets";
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
  onSaveIntent,
  pending,
}: {
  asset: ProjectAssetRow;
  onDelete: (a: ProjectAssetRow) => void;
  onSaveIntent: (a: ProjectAssetRow, formData: FormData) => void;
  pending: boolean;
}) {
  const [confirm, setConfirm] = useState(false);
  const isImage = ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(asset.mime_type);
  const typeLabel = isImage ? "Imagen" : asset.mime_type === "application/pdf" ? "PDF" : asset.mime_type.startsWith("audio/") ? "Audio" : "Archivo";
  const [previewFailed, setPreviewFailed] = useState(false);
  const authorized = asset.purpose === "invitation" && !!asset.usage_consent_at;
  const [intent, setIntent] = useState<string>(asset.asset_intent ?? "");
  const originalUrl = `/api/admin/projects/${asset.project_id}/assets/${asset.id}`;
  return (
    <li className="group flex flex-col overflow-hidden rounded-xl border bg-white shadow-sm transition hover:shadow-md dark:bg-zinc-900 dark:border-zinc-800">
      <div className="relative flex h-36 items-center justify-center overflow-hidden bg-zinc-50 dark:bg-zinc-800">
        {isImage && !asset.recovery_state && !previewFailed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`${originalUrl}?thumb=1`}
            onError={() => setPreviewFailed(true)}
            alt={asset.filename}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex flex-col items-center gap-1 text-zinc-500">
            <span className="text-2xl">📄</span>
            <span className="text-xs font-medium">{asset.recovery_state ? "Operación pendiente" : previewFailed ? "Vista previa no disponible" : typeLabel}</span>
          </div>
        )}
        <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-medium text-zinc-700 shadow dark:bg-zinc-900/90 dark:text-zinc-200">
          {typeLabel}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="truncate text-sm font-medium" title={asset.filename}>
          {asset.filename}{asset.recovery_state ? " · Operación pendiente: reintenta la carga o pulsa Eliminar" : ""}
        </p>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {formatBytes(asset.byte_size)} · {formatRelative(asset.created_at)}
        </p>
        <p className="text-xs font-medium">{authorized ? "Autorizado para invitación" : asset.purpose === "reference" ? "Solo referencia" : "Sin clasificar"}</p>
        <p className="text-xs text-muted-foreground">{asset.usage_consent_at ? "Autorización de uso registrada" : "Sin autorización de uso registrada"}</p>
        {!asset.recovery_state && <div className="flex gap-3 text-sm underline"><a href={originalUrl} target="_blank" rel="noreferrer">Abrir original</a><a href={`${originalUrl}?download=1`} target="_blank" rel="noreferrer">Descargar</a></div>}
        {isImage && authorized && !asset.recovery_state && (
          <form
            className="mt-2 grid gap-2 rounded-lg border border-zinc-200 p-2 dark:border-zinc-700"
            onSubmit={(event) => {
              event.preventDefault();
              onSaveIntent(asset, new FormData(event.currentTarget));
            }}
          >
            <label className="grid gap-1 text-[11px] font-medium text-zinc-500">
              Uso en la invitación
              <select name="assetIntent" value={intent} onChange={(event) => setIntent(event.target.value)} disabled={pending} className="rounded border bg-white px-2 py-1 text-xs dark:bg-zinc-900">
                <option value="">Sin asignar</option>
                <option value="hero">Foto principal</option>
                <option value="gallery">Galería</option>
                <option value="logo">Logo</option>
              </select>
            </label>
            {intent === "gallery" && (
              <label className="grid gap-1 text-[11px] text-zinc-500">
                Orden en la galería (0 es la primera)
                <input name="displayOrder" type="number" min="0" max="23" required defaultValue={asset.display_order ?? ""} disabled={pending} className="rounded border bg-white px-2 py-1 text-xs dark:bg-zinc-900" />
              </label>
            )}
            {intent && (
              <label className="grid gap-1 text-[11px] text-zinc-500">
                Descripción de la foto
                <input name="approvedAlt" required defaultValue={asset.approved_alt ?? ""} maxLength={300} disabled={pending} className="rounded border bg-white px-2 py-1 text-xs dark:bg-zinc-900" />
                <span>La leen los lectores de pantalla.</span>
              </label>
            )}
            <button type="submit" disabled={pending} className="rounded border px-2 py-1 text-xs font-medium hover:bg-zinc-50 disabled:opacity-50 dark:hover:bg-zinc-800">
              Guardar uso
            </button>
          </form>
        )}
        {typeLabel === "Audio" && authorized && !asset.recovery_state && (
          <form
            className="mt-2 grid gap-2 rounded-lg border border-zinc-200 p-2 dark:border-zinc-700"
            onSubmit={(event) => {
              event.preventDefault();
              onSaveIntent(asset, new FormData(event.currentTarget));
            }}
          >
            <audio controls preload="none" src={originalUrl} className="w-full" />
            <label className="grid gap-1 text-[11px] font-medium text-zinc-500">
              Uso en la invitación
              <select name="assetIntent" value={intent} onChange={(event) => setIntent(event.target.value)} disabled={pending} className="rounded border bg-white px-2 py-1 text-xs dark:bg-zinc-900">
                <option value="">Sin asignar</option>
                <option value="audio">Música</option>
              </select>
            </label>
            {intent === "audio" && <>
              <label className="grid gap-1 text-[11px] text-zinc-500">
                Título de la canción
                <input name="audioTitle" required defaultValue={asset.audio_title ?? ""} maxLength={160} disabled={pending} className="rounded border bg-white px-2 py-1 text-xs dark:bg-zinc-900" />
              </label>
              <label className="grid gap-1 text-[11px] text-zinc-500">
                Artista (opcional)
                <input name="audioArtist" defaultValue={asset.audio_artist ?? ""} maxLength={160} disabled={pending} className="rounded border bg-white px-2 py-1 text-xs dark:bg-zinc-900" />
              </label>
            </>}
            {!intent && <input type="hidden" name="audioTitle" value="" />}
            <button type="submit" disabled={pending} className="rounded border px-2 py-1 text-xs font-medium hover:bg-zinc-50 disabled:opacity-50 dark:hover:bg-zinc-800">
              Guardar uso
            </button>
          </form>
        )}
        <p className="text-[11px] text-zinc-400">{formatDateEsCO(asset.created_at)}</p>
        <div className="mt-2">
          {!confirm ? (
            <button
              type="button"
              onClick={() => setConfirm(true)}
              disabled={pending}
              className="w-full rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:hover:bg-red-950/30"
            >
              Eliminar
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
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
                type="button"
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
  loadError = null,
}: {
  projectId: string;
  initialAssets: ProjectAssetRow[];
  loadError?: string | null;
}) {
  const router = useRouter();
  const uploadAttempt = useRef<AssetUploadAttempt>(null);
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
      const sizeError = await fitUpload(fd, "file");
      if (sizeError) { setError(sizeError); setStatus(null); return; }
      uploadAttempt.current = await prepareAssetUpload(fd, uploadAttempt.current, projectId);
      const result = await recoverAssetRequest(() => uploadProjectAsset(projectId, fd));
      if (!result.success) {
        if (result.code === "OPERATION_DELETED") { completeAssetUpload(uploadAttempt.current); uploadAttempt.current = null; }
        setError(result.error);
        setStatus(null);
        router.refresh();
        return;
      }
      setStatus(`Subido: ${file.name}`);
      completeAssetUpload(uploadAttempt.current);
      uploadAttempt.current = null;
      form.reset();
      router.refresh();
    });
  }

  function handleDelete(asset: ProjectAssetRow) {
    setError(null);
    setStatus(null);
    startTransition(async () => {
      const result = await recoverAssetRequest(() => deleteProjectAsset(projectId, asset.id));
      if (!result.success) setError(result.error);
      else setStatus("Archivo eliminado");
      router.refresh();
    });
  }

  function handleSaveIntent(asset: ProjectAssetRow, formData: FormData) {
    setError(null);
    setStatus("Guardando uso…");
    startTransition(async () => {
      const result = await updateProjectAssetIntent(projectId, asset.id, formData);
      if (!result.success) {
        setError(result.error);
        setStatus(null);
        router.refresh();
        return;
      }
      setStatus("Uso guardado");
      router.refresh();
    });
  }

  return (
    <div>
      <form onSubmit={handleUpload} className="flex flex-wrap items-end gap-3 rounded-xl border bg-zinc-50 p-4 dark:bg-zinc-900 dark:border-zinc-800">
        <div className="min-w-[200px] flex-1">
          <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Archivo (imagen, audio o PDF; audio y PDF, máx. 4 MB)
          </label>
          <input
            type="file"
            name="file"
            accept="image/jpeg,image/png,image/webp,image/gif,audio/mpeg,audio/mp4,audio/ogg,application/pdf"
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

      {loadError ? <div role="alert" className="mt-4"><p>{loadError}</p><button type="button" onClick={() => router.refresh()}>Reintentar consulta</button></div> : initialAssets.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed p-8 text-center dark:border-zinc-800">
          <p className="text-2xl">📁</p>
          <p className="mt-2 text-sm font-medium">Sin archivos</p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Los envía el cliente en su formulario privado o los subes tú.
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
                  <AssetCard key={a.id} asset={a} onDelete={handleDelete} onSaveIntent={handleSaveIntent} pending={isPending} />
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
                  <AssetCard key={a.id} asset={a} onDelete={handleDelete} onSaveIntent={handleSaveIntent} pending={isPending} />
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
                  <AssetCard key={a.id} asset={a} onDelete={handleDelete} onSaveIntent={handleSaveIntent} pending={isPending} />
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
