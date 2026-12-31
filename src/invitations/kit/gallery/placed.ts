/** A photo of the page's gallery, for the scene that draws it. `button` opens it large and stays over the drawing. */
export type PlacedPhoto = { button: HTMLElement; image: HTMLImageElement };

/**
 * Takes the gallery out of its grid so a scene can place it, and asks for the
 * photos, which until now waited because they were far from the screen.
 * `arrived` runs each time one more can be drawn. One that fails to load stays
 * as the material of the design.
 */
export function placePhotos(stage: HTMLElement, arrived: () => void): PlacedPhoto[] {
  const list = stage.querySelector<HTMLElement>("[data-gallery]");
  if (!list) return [];
  list.dataset.placed = "";
  return [...list.querySelectorAll<HTMLElement>("button")].map((button) => {
    const image = button.querySelector("img")!;
    image.loading = "eager";
    image.decode().then(arrived, () => {});
    return { button, image };
  });
}
export const canDraw = (image: HTMLImageElement | undefined): image is HTMLImageElement => Boolean(image?.complete && image.naturalWidth);

/** Fills a box without deforming the photo. What does not fit is cut mostly from below, because faces are usually near the top. */
export function drawCover(c: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, w: number, h: number, focus = 0.2) {
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight), sw = w / scale, sh = h / scale;
  c.drawImage(image, (image.naturalWidth - sw) / 2, (image.naturalHeight - sh) * focus, sw, sh, x, y, w, h);
}

/**
 * How many photos go in each row. Three in a row only when there are many, so
 * on a phone no photo gets narrower than a third of the screen.
 */
export function rowsOf(photos: number, tall: boolean): number[] {
  if (!tall) return photos <= 3 ? [photos] : [Math.floor(photos / 2), Math.ceil(photos / 2)];
  return [[], [1], [1, 1], [1, 2], [2, 2], [2, 1, 2], [2, 2, 2], [2, 3, 2], [3, 2, 3]][Math.min(photos, 8)];
}
