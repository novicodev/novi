import type { CSSProperties } from "react";

/** A point in the illustration, as fractions of its width and height. */
export type ArtworkPoint = { x: number; y: number };

/**
 * One illustration tells the whole story, so it is described once: where the
 * scroll enters, and which corners are worth framing in the inner windows.
 */
export type StoryArtwork = {
  src: string;
  alt: string;
  width: number;
  height: number;
  /** The door the opening scene travels through. */
  door: ArtworkPoint;
  windows: { venue: ArtworkPoint; dressCode: ArtworkPoint; gifts: ArtworkPoint; note: ArtworkPoint };
};

const clamp = (value: number) => Math.min(100, Math.max(0, value));

/** Frames `point` in a box of the given aspect (width / height) without a second image file. */
export function frameArtwork(artwork: StoryArtwork, point: ArtworkPoint, zoom: number, aspect: number): CSSProperties {
  const height = zoom * (artwork.height / artwork.width) * aspect; // image height, in box heights
  const position = (center: number, size: number) => clamp(((center * size - 0.5) / (size - 1)) * 100);
  return {
    aspectRatio: String(aspect),
    backgroundImage: `url("${artwork.src}")`,
    backgroundSize: `${zoom * 100}% auto`,
    backgroundPosition: `${position(point.x, zoom).toFixed(2)}% ${position(point.y, height).toFixed(2)}%`,
  };
}
