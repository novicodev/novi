import sharp from "sharp";

/** Enough to enlarge a photo on any phone and on most computers. */
const MAX_SIDE = 1600;

/**
 * The public copy of a gallery photo. A gallery shows several originals of up
 * to 4 MB, too heavy for a phone on mobile data. The copy also leaves behind
 * the metadata of the camera, such as the place where the photo was taken.
 */
export async function lightGalleryPhoto(original: Blob): Promise<Blob> {
  const copy = await sharp(await original.arrayBuffer(), { failOn: "none" })
    .rotate() // Phones store the orientation in EXIF, which the copy drops.
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();
  return new Blob([new Uint8Array(copy)], { type: "image/webp" });
}
