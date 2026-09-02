"use client";

import { useRef, useState } from "react";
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
  return `${(bytes / 1024).toFixed(1)} KB`;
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

  return (
    <section className="flex flex-col gap-8" data-testid="assets-screen">
      <header className="flex flex-col gap-2">
        <h2 className="text-2xl font-medium">Assets</h2>
        <p className="text-sm text-muted-foreground">Añade hasta 5 archivos (máx. 10 MiB cada uno). Opcional — puedes continuar sin archivos.</p>
      </header>

      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-2">
          <span className="text-sm font-medium">Archivos</span>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
            onChange={(e) => handleFiles(e.target.files)}
            className="text-sm"
            aria-label="Seleccionar archivos"
          />
        </label>
        <p className="text-xs text-muted-foreground">Máximo 5 archivos · 10 MiB por archivo · JPEG/PNG/WebP/GIF/PDF</p>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

        {stagedAssets.length > 0 && (
          <ul className="flex flex-col gap-2" data-testid="staged-assets">
            {stagedAssets.map((asset) => (
              <li key={asset.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                <span className="flex flex-col">
                  <span className="text-sm font-medium">{asset.name}</span>
                  <span className="text-xs text-muted-foreground">{asset.type || "archivo"} · {formatSize(asset.size)}</span>
                </span>
                <span className="flex items-center gap-2">
                  {asset.objectUrl && asset.type.startsWith("image/") && (
                    <img src={asset.objectUrl} alt={asset.name} className="h-10 w-10 rounded object-cover" />
                  )}
                  <Button type="button" variant="ghost" size="sm" onClick={() => onRemove(asset.id)}>Quitar</Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-between gap-4">
        <Button type="button" variant="ghost" onClick={onBack}>Volver</Button>
        <Button type="button" onClick={onNext}>Continuar</Button>
      </div>
    </section>
  );
}
