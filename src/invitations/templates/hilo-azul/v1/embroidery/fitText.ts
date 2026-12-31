import { contextOf, createCanvas } from "./thread";

/** Where one piece of the page's real text goes. `font` carries a "$" where the size belongs. */
export type SceneText = {
  x: number; y: number; s: number; f: string; c: string; lines: string[];
  leading?: number; align?: "center" | "right"; box?: [number, number]; bg?: string;
  /** Drawn by the scene and hidden from assistive technology; it has no element of its own. */
  label?: boolean;
};
export type TextMap = Record<string, SceneText>;
export type StackItem = {
  k: string; t: string; s: number; f: string; c: string;
  leading?: number; before?: number; height?: number; min?: number; box?: [number, number]; bg?: string;
};

const widths = new Map<string, number>();
export function measure(text: string, size: number, font: string) {
  const key = `${font}|${text}`;
  let width = widths.get(key);
  if (width === undefined) {
    const c = contextOf(createCanvas(8, 8));
    c.font = font.replace("$", "100");
    widths.set(key, width = c.measureText(text).width);
  }
  return (width * size) / 100;
}
/** Drops measures taken before the fonts were ready. */
export const forgetMeasures = () => widths.clear();

function breakLines(text: string, size: number, font: string, width: number) {
  return text.split("\n").flatMap((paragraph) => paragraph.trim().split(/[ \t]+/).reduce<string[]>((lines, word) => {
    const next = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
    if (lines.length && measure(next, size, font) > width) lines.push(word);
    else lines[Math.max(0, lines.length - 1)] = next;
    return lines;
  }, []));
}
/** Breaks into lines and only then shrinks, until the text fits its place. */
export function fitText(text: string, { s, f, width, height = Infinity, leading = 1.3, min = 0.55 }: { s: number; f: string; width: number; height?: number; leading?: number; min?: number }) {
  for (let k = 1; ; k -= 0.04) {
    const size = s * k, lines = breakLines(text, size, f, width), total = lines.length * size * leading;
    if ((total <= height && lines.every((line) => measure(line, size, f) <= width + 0.5)) || k <= min) return { lines, size, height: total };
  }
}
/** Each item starts where the previous one ended, so a missing answer leaves no gap. Returns the end. */
export function stackText(target: TextMap, x: number, y: number, width: number, items: Array<StackItem | null | undefined | false | "">) {
  for (const item of items) {
    if (!item || !item.t) continue;
    y += item.before ?? 0;
    const { k, t, s, f, c, box, bg, leading = 1.3 } = item;
    if (box) { target[k] = { x, y, s, f, c, box, bg, lines: [t] }; y += box[1]; continue; }
    const fitted = fitText(t, { s, f, width, height: item.height, leading, min: item.min });
    target[k] = { x, y, s: fitted.size, f, c, leading, lines: fitted.lines };
    y += fitted.height;
  }
  return y;
}
/** One line for a short name, two or three for a long one, with the letters as large as possible. */
export function fitName(name: string, width: number, max: number, height: number, font: string, leading = 0.92) {
  const words = name.trim().split(/\s+/).reduce<string[]>((parts, word) => {
    if (parts.length && /(^| )(de|del|la|las|los|y)$/i.test(parts[parts.length - 1])) parts[parts.length - 1] += ` ${word}`;
    else parts.push(word);
    return parts;
  }, []);
  const split = (from: number, count: number): string[][] => {
    if (count === 1) return [[words.slice(from).join(" ")]];
    const options: string[][] = [];
    for (let to = from + 1; to <= words.length - count + 1; to++) for (const rest of split(to, count - 1)) options.push([words.slice(from, to).join(" "), ...rest]);
    return options;
  };
  const options = [1, 2, 3].slice(0, words.length).flatMap((count) => split(0, count)).map((lines) => ({
    lines, size: Math.min((100 * width) / Math.max(...lines.map((line) => measure(line, 100, font))), max, height / (0.9 + leading * (lines.length - 1))),
  }));
  const largest = Math.max(...options.map((option) => option.size));
  const fewest = options.find((option) => option.size >= largest * 0.86)!.lines.length;
  return options.filter((option) => option.lines.length === fewest).reduce((best, option) => (option.size > best.size ? option : best));
}
