import sharp from "sharp";

/**
 * Enough to enlarge a photo on any phone and on most computers. The main photo
 * fills upright frames, so its height is what counts: a landscape one keeps
 * more width, because the frame cuts its sides.
 */
const LIMITS = { gallery: { width: 1600, height: 1600 }, hero: { width: 2400, height: 1600 } };
type PhotoRole = keyof typeof LIMITS;

/** A GIF chosen as the main photo can move, and a copy would stop it. */
export const isLightened = (role: string, mimeType: string): role is PhotoRole =>
  role === "gallery" || (role === "hero" && mimeType !== "image/gif");

/**
 * The public copy of a photo. The originals weigh up to 4 MB, too heavy for a
 * phone on mobile data. The copy also leaves behind the metadata of the camera,
 * such as the place where the photo was taken.
 */
export async function lightPhoto(original: Blob, role: PhotoRole): Promise<Blob> {
  const copy = await sharp(await original.arrayBuffer(), { failOn: "none" })
    .rotate() // Phones store the orientation in EXIF, which the copy drops.
    .resize({ ...LIMITS[role], fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();
  return new Blob([new Uint8Array(copy)], { type: "image/webp" });
}
