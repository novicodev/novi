

export const clamp = (v        , a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a        , b        , t        ) => a + (b - a) * t;
/** The part of `u` between `a` and `b`, softened at both ends. */
export const part = (u        , a        , b        ) => { const t = clamp((u - a) / (b - a)); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2;


export const isWide = ({ W, H }      ) => W > 700 && W > H * 1.05;

/** Images of the design, asked for once. `ready` runs each time one arrives. */
export const HERE = "arte/";
const images = new Map                                 ();
/** Whoever draws with images asks here to be told when one arrives. */
export const waiting = new Set            ();
export function picture(name        ) {
  if (!images.has(name)) {
    images.set(name, null);
    void (async () => { const image = new Image(); image.src = `${HERE}${name}.webp`; await image.decode().catch(() => {}); if (image.naturalWidth) { images.set(name, image); waiting.forEach((run) => run()); } })();
  }
  return images.get(name) ?? null;
}

/**
 * The couple writes both names in one answer, in the order they want. If it
 * cannot be told where one ends, the design receives the whole answer and "".
 */
export function couple(names        )                   {
  const match = names.trim().match(/^(.+?)\s+(?:y|e|&|\+)\s+(.+)$/i);
  return match ? [match[1].trim(), match[2].trim()] : [names.trim(), ""];
}

/* Texts: they are the ones of the page. They are measured here so that the art knows where they are. */
let ruler                                  = null;
export function wrap(text        , font        , width        ) {
  ruler ??= document.createElement("canvas").getContext("2d") ;
  ruler.font = font;
  const lines           = [];
  let widest = 0;
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.trim().split(/[ \t]+/)) { const next = line ? `${line} ${word}` : word; if (line && ruler.measureText(next).width > width) { lines.push(line); line = word; } else line = next; }
    lines.push(line);
  }
  for (const line of lines) widest = Math.max(widest, ruler.measureText(line).width);
  return { lines: lines.length, widest };
}
export const measure = (text        , font        ) => wrap(text, font, 1e6).widest;

/** Puts a text in a box, lowering the letter until it fits. Returns its height. */
export function put(style                       , element                    , box                                                , look      ) {
  if (!element) return 0;
  const { min = 15, family, weight = 400, italic, leading, color, align = "left" } = look, text = element.textContent ?? "", slant = italic ? "italic " : "";
  let size = look.size, height = 0;
  for (;;) {
    const { lines, widest } = wrap(text, `${slant}${weight} ${size}px ${family}`, box.w);
    height = lines * size * leading;
    if ((height <= box.h && widest <= box.w) || size <= min) break;
    size = Math.max(min, size * 0.96);
  }
  Object.assign(element, { __alto: height });
  style(element, { position: "absolute", left: `${box.x}px`, top: `${box.y}px`, width: `${Math.ceil(box.w) + 1}px`, maxWidth: "none", margin: "0", font: `${slant}${weight} ${size.toFixed(1)}px/${leading} ${family}`, color, textAlign: align, zIndex: "2" });
  return height;
}
export const seen = (style                       , element                    , light        , rise = 0) => style(element, { opacity: light.toFixed(3), transform: `translateY(${rise.toFixed(1)}px)`, visibility: light < 0.01 ? "hidden" : "visible" });
