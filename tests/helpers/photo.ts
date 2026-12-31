/** A real image of 3 by 4 pixels: publishing reads the photo to make its light copy. */
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAMAAAAECAIAAADETxJQAAAAF0lEQVR42mM80ZHGwMDAwMDAxAAD2FgAQi4Bvg0yhuMAAAAASUVORK5CYII=";

export const samplePhoto = () => new Blob([Buffer.from(PNG, "base64")], { type: "image/png" });
