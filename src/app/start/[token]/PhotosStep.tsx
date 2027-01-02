"use client";

import { useRef, useState, type Dispatch, type SetStateAction } from "react";
import { ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OnboardingTitle } from "@/components/onboarding/onboarding-primitives";
import { deleteProjectOnboardingAsset, uploadProjectOnboardingAsset } from "@/lib/actions/project-onboarding";
import { photoErrorMessage, PHOTO_TYPES, PHOTO_TYPE_ERROR } from "@/lib/onboarding/photos";
import { fitUpload } from "@/lib/storage/fit-upload";
import { completeAssetUpload, prepareAssetUpload, recoverAssetRequest } from "@/lib/storage/project-asset-upload-attempt";
import { MAX_CLIENT_PROJECT_ASSETS } from "@/lib/storage/project-assets";

type Intent = "hero" | "gallery";
export type PhotoAsset = {
  id: string; filename: string; recovery_state?: string; preview_url?: string | null;
  asset_intent?: string | null; display_order?: number | null; usage_consent_at?: string | null;
};
/** A chosen photo that is not stored yet. The file stays here so that a retry needs no new selection. */
type Upload = { file: File; url: string; intent: Intent; order?: number; state: "waiting" | "uploading" | "failed"; error?: string };

export function PhotoThumbnail({ asset, className = "" }: { asset: Pick<PhotoAsset, "filename" | "preview_url">; className?: string }) {
  const [broken, setBroken] = useState(false);
  const box = `overflow-hidden rounded-lg border border-border bg-muted ${className}`;
  if (!asset.preview_url || broken) return <span className={`flex items-center justify-center p-2 text-center text-xs break-all text-muted-foreground ${box}`}>{asset.filename}</span>;
  // eslint-disable-next-line @next/next/no-img-element -- Private, short-lived link: the image optimizer must not cache it.
  return <img src={asset.preview_url} alt={asset.filename} decoding="async" onError={() => setBroken(true)} className={`object-cover ${box}`} />;
}

/** One request may find that its earlier attempt was already discarded; a fresh one then replaces it. */
async function sendPhoto(token: string, upload: Upload) {
  const data = new FormData();
  data.set("token", token); data.set("file", upload.file); data.set("purpose", "invitation"); data.set("usageConsent", "true"); data.set("assetIntent", upload.intent);
  if (upload.order !== undefined) data.set("displayOrder", String(upload.order));
  const problem = await fitUpload(data, "file");
  if (problem) return { success: false as const, error: problem };
  for (let retried = false; ; retried = true) {
    const attempt = await prepareAssetUpload(data, null, "onboarding");
    const result = await recoverAssetRequest(() => uploadProjectOnboardingAsset(data));
    // Without a reply the attempt keeps its id: the photo may already be stored.
    if (result.success || result.code !== "RECOVERY_REQUIRED") completeAssetUpload(attempt);
    if (result.success || result.code !== "OPERATION_DELETED" || retried) return result;
  }
}

export function PhotosStep({ token, assets, onAssets, gallery, busy, onBusy }: {
  token: string; assets: PhotoAsset[]; onAssets: Dispatch<SetStateAction<PhotoAsset[]>>; gallery: boolean; busy: boolean; onBusy: (busy: boolean) => void;
}) {
  const heroInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [consent, setConsent] = useState(() => assets.some((asset) => asset.usage_consent_at));
  const [askConsent] = useState(!consent);
  const [message, setMessage] = useState("");

  const hero = assets.find((asset) => asset.asset_intent === "hero");
  const galleryPhotos = assets.filter((asset) => asset.asset_intent === "gallery").sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
  const others = assets.filter((asset) => asset.asset_intent !== "hero" && asset.asset_intent !== "gallery");
  const heroUpload = uploads.find((upload) => upload.intent === "hero");
  const galleryUploads = uploads.filter((upload) => upload.intent === "gallery");
  // The main photo keeps its place within the limit even before it is chosen.
  const room = MAX_CLIENT_PROJECT_ASSETS - assets.length - (hero ? 0 : 1) - galleryUploads.length;

  function choose(files: File[], intent: Intent) {
    if (!files.length) return;
    const photos = files.filter((file) => PHOTO_TYPES.includes(file.type));
    const accepted = photos.slice(0, intent === "hero" ? 1 : room);
    const notices: string[] = [];
    if (photos.length < files.length) notices.push(files.length === 1 ? PHOTO_TYPE_ERROR : "Dejamos fuera los archivos que no son fotos JPG, PNG o WebP.");
    if (accepted.length < photos.length) notices.push(`El máximo es ${MAX_CLIENT_PROJECT_ASSETS} fotos en total: ${accepted.length === 1 ? "tomamos solo la primera" : `tomamos las primeras ${accepted.length}`}.`);
    setMessage(notices.join(" "));
    if (!accepted.length) return;
    const firstOrder = Math.max(-1, ...galleryPhotos.map((asset) => asset.display_order ?? -1), ...galleryUploads.map((upload) => upload.order ?? -1)) + 1;
    const added = accepted.map((file, index): Upload => ({ file, url: URL.createObjectURL(file), intent, order: intent === "gallery" ? firstOrder + index : undefined, state: "waiting" }));
    setUploads([...uploads.filter((upload) => intent === "gallery" || upload.intent !== "hero"), ...added]);
    // Without permission the photos are held here; "Continuar" waits so that they are not lost.
    if (consent) void send(added); else onBusy(true);
  }

  /** One at a time: a phone connection finishes sooner, and one failure does not stop the rest. */
  async function send(queue: Upload[]) {
    const update = (url: string, change: Partial<Upload>) => setUploads((current) => current.map((upload) => upload.url === url ? { ...upload, ...change } : upload));
    onBusy(true);
    let saved = 0;
    for (const next of queue) update(next.url, { state: "waiting", error: undefined });
    for (const next of queue) {
      update(next.url, { state: "uploading" });
      try {
        const result = await sendPhoto(token, next);
        if (!result.success) { update(next.url, { state: "failed", error: photoErrorMessage(result) }); continue; }
        const photo: PhotoAsset = { ...result.data, asset_intent: next.intent, display_order: next.order ?? null, preview_url: next.url };
        onAssets((current) => [...current.filter((asset) => asset.id !== photo.id && (next.intent !== "hero" || asset.asset_intent !== "hero")), photo]);
        setUploads((current) => current.filter((upload) => upload.url !== next.url));
        saved += 1;
      } catch {
        update(next.url, { state: "failed", error: "No pudimos preparar la foto. Reintenta o elige otra." });
      }
    }
    if (saved) setMessage((notice) => [notice, saved === 1 ? "Foto guardada." : `${saved} fotos guardadas.`].filter(Boolean).join(" "));
    onBusy(false);
  }

  function discard(upload: Upload) {
    const rest = uploads.filter((other) => other.url !== upload.url);
    setUploads(rest);
    if (upload.state === "waiting" && !rest.some((other) => other.state === "waiting")) onBusy(false);
  }

  async function remove(asset: PhotoAsset) {
    setMessage(""); onBusy(true);
    const result = await recoverAssetRequest(() => deleteProjectOnboardingAsset({ token, assetId: asset.id }));
    if (result.success) onAssets((current) => current.filter((candidate) => candidate.id !== asset.id));
    else setMessage("No pudimos eliminar la foto. Reintenta en un momento.");
    onBusy(false);
  }

  const uploading = uploads.some((upload) => upload.state === "uploading");
  const status = (current: Upload) => current.state === "uploading"
    ? <p role="status" className="text-sm text-muted-foreground">Subiendo…</p>
    : current.state === "waiting"
      ? <div className="flex flex-wrap items-center gap-2"><p role="status" className="text-sm">{consent ? "En espera" : "Marca la autorización de arriba y la subimos."}</p>{!consent && <Button type="button" variant="ghost" className="min-h-11" onClick={() => discard(current)}>Descartar</Button>}</div>
      : <div role="alert" className="onboarding-status flex flex-col gap-3 rounded-lg p-3 text-sm" data-tone="error">
        <p>{current.error}{current.intent === "hero" && hero ? " Tu foto anterior sigue guardada." : ""}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={() => { setMessage(""); void send([current]); }}>Reintentar</Button>
          <Button type="button" variant="ghost" className="min-h-11" disabled={busy} onClick={() => discard(current)}>Descartar</Button>
        </div>
      </div>;
  const picker = (id: string, ref: React.RefObject<HTMLInputElement | null>, intent: Intent) =>
    <input ref={ref} id={id} type="file" hidden multiple={intent === "gallery"} accept={PHOTO_TYPES.join(",")} onChange={(event) => { choose([...(event.target.files ?? [])], intent); event.target.value = ""; }} />;
  const removeButton = (asset: PhotoAsset, label: string) =>
    <Button type="button" variant="ghost" className="min-h-11" aria-label={label} disabled={busy} onClick={() => void remove(asset)}>Eliminar</Button>;

  return <>
    <OnboardingTitle lead="Tus" accent="fotos" description="Se guardan solas al elegirlas. Si aún no las tienes, puedes enviarlas después." />
    {askConsent && <label className="flex min-h-11 items-start gap-3 text-base"><input type="checkbox" checked={consent} disabled={uploading} onChange={(event) => { setConsent(event.target.checked); const held = uploads.filter((upload) => upload.state === "waiting"); if (event.target.checked && held.length) void send(held); }} className="mt-0.5 size-5 shrink-0 accent-[var(--primary)]" /><span>Autorizo el uso de mis fotos en la invitación. Tengo permiso de quienes aparecen y, si hay menores de edad, soy su representante legal o tengo su autorización.</span></label>}

    <section aria-labelledby="hero-photo-title" className="flex flex-col gap-3" data-testid="hero-photo">
      <h2 id="hero-photo-title" className="onboarding-form-section-title">Foto principal</h2>
      {picker("production-photo", heroInput, "hero")}
      {heroUpload || hero
        ? <PhotoThumbnail key={heroUpload?.url ?? hero!.id} asset={heroUpload ? { filename: heroUpload.file.name, preview_url: heroUpload.url } : hero!} className={`aspect-[4/5] w-full max-w-56 ${heroUpload ? "opacity-60" : ""}`} />
        : <button type="button" disabled={busy} onClick={() => heroInput.current?.click()} className="onboarding-upload-dropzone flex aspect-[4/5] w-full max-w-56 flex-col items-center justify-center gap-2 rounded-t-full rounded-b-xl px-4 text-base font-medium"><ImagePlus className="size-6" aria-hidden="true" />Elegir foto</button>}
      {heroUpload && status(heroUpload)}
      {hero && !heroUpload && <div className="flex gap-2"><Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={() => heroInput.current?.click()}>Cambiar foto</Button>{removeButton(hero, "Eliminar foto principal")}</div>}
    </section>

    {gallery && <section aria-labelledby="gallery-photos-title" className="flex flex-col gap-3" data-testid="gallery-photos">
      <h2 id="gallery-photos-title" className="onboarding-form-section-title">Galería</h2>
      {picker("gallery-photo", galleryInput, "gallery")}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {galleryPhotos.map((asset, index) => <li key={asset.id} className="flex flex-col gap-1"><PhotoThumbnail asset={asset} className="aspect-square w-full" />{removeButton(asset, `Eliminar foto ${index + 1} de la galería`)}</li>)}
        {galleryUploads.map((upload) => <li key={upload.url} className="flex flex-col gap-2"><PhotoThumbnail asset={{ filename: upload.file.name, preview_url: upload.url }} className="aspect-square w-full opacity-60" />{status(upload)}</li>)}
        {room > 0 && <li><button type="button" disabled={busy} onClick={() => galleryInput.current?.click()} className="onboarding-upload-dropzone flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-xl px-2 text-sm font-medium"><ImagePlus className="size-6" aria-hidden="true" />Agregar fotos</button></li>}
      </ul>
      <p className="text-sm text-muted-foreground">Hasta {MAX_CLIENT_PROJECT_ASSETS} fotos en total, contando la principal.</p>
    </section>}

    {others.length > 0 && <section className="flex flex-col gap-3"><h2 className="onboarding-form-section-title">Otros archivos enviados</h2><ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">{others.map((asset) => <li key={asset.id} className="flex flex-col gap-1"><PhotoThumbnail asset={asset} className="aspect-square w-full" />{removeButton(asset, `Eliminar ${asset.filename}`)}</li>)}</ul></section>}
    <p role="status" aria-live="polite" className="text-sm empty:hidden">{message}</p>
  </>;
}
