"use client";

import { useRef, useState, type DragEvent } from "react";
import { FileText, ImageIcon, Upload, X } from "lucide-react";
import type { StagedAssetMeta } from "@/lib/onboarding/wizard";
import { Button } from "@/components/ui/button";

/**
 * Assets staging screen (PR2 task 2.2): in-memory / FormData staging only.
 * - 0..5 files, 10 MiB each, MIME allowlist deferred to slice 3 validation.
 * - Previews via Object URLs; removal revokes URL (store handles revocation).
 * - Binaries live only in Zustand stagedAssets; never serialized to localStorage.
 */

const MAX_ASSETS = 5;
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MiB
const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"] as const;

type AssetsScreenProps = {
  stagedAssets: StagedAssetMeta[];
  onAdd: (assets: StagedAssetMeta[], files?: File[]) => void;
  onRemove: (id: string) => void;
  onNext: () => void;
  onBack: () => void;
};

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AssetsScreen({ stagedAssets, onAdd, onRemove, onNext, onBack }: AssetsScreenProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  function handleFiles(files: FileList | null) {
    if (!files) return;
    const list = Array.from(files);
    if (stagedAssets.length + list.length > MAX_ASSETS) {
      setError(`Máximo ${MAX_ASSETS} archivos`);
      return;
    }
    const staged: StagedAssetMeta[] = [];
    for (const file of list) {
      if (file.size > MAX_FILE_SIZE) {
        setError(`${file.name} excede 10 MiB`);
        return;
      }
      if (!(ALLOWED_MIME as readonly string[]).includes(file.type) && file.type !== "") {
        // allow empty type (some browsers) but surface otherwise
        setError(`${file.name}: formato no permitido`);
        return;
      }
      if (file.name.length > 255) {
        setError(`${file.name}: nombre demasiado largo`);
        return;
      }
      const objectUrl = typeof URL !== "undefined" && URL.createObjectURL ? URL.createObjectURL(file) : "";
      staged.push({ id: `${Date.now()}-${file.name}`, name: file.name, size: file.size, type: file.type, objectUrl });
    }
    setError(null);
    if (staged.length) onAdd(staged, list);
    if (inputRef.current) inputRef.current.value = "";
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    handleFiles(event.dataTransfer.files);
  }

  return (
    <section className="flex flex-col gap-8" data-testid="assets-screen">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium text-muted-foreground">Este paso es opcional</p>
        <h2 className="text-2xl font-medium sm:text-3xl">Fotos y archivos</h2>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">Comparte fotos, referencias visuales —por ejemplo del vestido o la decoración—, inspiración u otros archivos que quieras usar. Si todavía no los tienes, puedes enviarnos el formulario igualmente.</p>
      </header>

      <div className="flex flex-col gap-4">
        <div
          className="flex min-h-48 flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-foreground/25 bg-background/50 px-5 py-8 text-center transition-colors hover:border-foreground/50"
          onDragOver={(event) => event.preventDefault()}
          onDrop={handleDrop}
        >
          <span className="flex size-12 items-center justify-center rounded-full bg-muted" aria-hidden="true"><Upload className="size-5" /></span>
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium">Arrastra tus archivos aquí</p>
            <p className="text-xs text-muted-foreground">o selecciónalos desde tu dispositivo</p>
          </div>
          <input ref={inputRef} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,application/pdf" onChange={(e) => handleFiles(e.target.files)} className="sr-only" aria-label="Seleccionar archivos" />
          <Button type="button" variant="outline" onClick={() => inputRef.current?.click()} disabled={stagedAssets.length >= MAX_ASSETS}>Seleccionar archivos</Button>
          <p className="text-xs text-muted-foreground">Hasta 5 archivos · 10 MiB cada uno · JPG, PNG, WebP, GIF o PDF</p>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

        {stagedAssets.length > 0 && (
          <ul className="flex flex-col gap-2" data-testid="staged-assets">
            {stagedAssets.map((asset) => (
              <li key={asset.id} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-3">
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
                    {asset.objectUrl && asset.type.startsWith("image/") ? (
                      // A blob URL only exists for the current local preview.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={asset.objectUrl} alt="" className="size-full object-cover" />
                    ) : asset.type === "application/pdf" ? <FileText className="size-4" /> : <ImageIcon className="size-4" />}
                  </span>
                  <span className="flex min-w-0 flex-col">
                  <span className="text-sm font-medium">{asset.name}</span>
                  <span className="text-xs text-muted-foreground">{asset.type || "archivo"} · {formatSize(asset.size)}</span>
                </span>
                </span>
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`Quitar ${asset.name}`} onClick={() => onRemove(asset.id)}><X /></Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-between gap-4 border-t pt-6">
        <Button type="button" variant="ghost" onClick={onBack}>Volver</Button>
        <Button type="button" onClick={onNext}>{stagedAssets.length ? "Guardar y continuar" : "Continuar sin archivos"}</Button>
      </div>
    </section>
  );
}
