import type { Scene, Scenes } from "@/invitations/kit/scenes/stage";
const clamp = (p: number) => Math.min(1, Math.max(0, p));
const sheet = [0, 0, 418, 418];
const cells = [
  [52, 19, 316, 374],
  [423, 10, 410, 384],
  [856, 15, 371, 389],
  [13, 419, 390, 395],
  [410, 487, 414, 284],
  [839, 514, 412, 227],
  [7, 858, 394, 381],
  [440, 861, 372, 364],
  [851, 860, 392, 360],
];
// Use the white margins of the sprite sheet as a transparency mask.
// Only touch the connected exterior so that highlights inside the jewels remain bright.
const masks = new Map<number, Promise<string>>();
function silhouette(index: number) {
  if (!masks.has(index))
    masks.set(
      index,
      (async () => {
        const source = new Image();
        source.src = "/invitation-releases/medianoche/v1/cristal.webp";
        await source.decode();
        const [x, y, w, h] = cells[index];
        const layer = document.createElement("canvas");
        layer.width = w;
        layer.height = h;
        const c = layer.getContext("2d")!;
        c.drawImage(source, x, y, w, h, 0, 0, w, h);
        const bitmap = c.getImageData(0, 0, w, h),
          data = bitmap.data;
        const pending: number[] = [];
        function visit(i: number) {
          const p = i * 4;
          if (!data[p + 3] || Math.min(data[p], data[p + 1], data[p + 2]) < 239)
            return;
          data[p + 3] = 0;
          pending.push(i);
        }
        for (let i = 0; i < w; i++) {
          visit(i);
          visit(w * (h - 1) + i);
        }
        for (let i = 0; i < h; i++) {
          visit(i * w);
          visit(i * w + w - 1);
        }
        while (pending.length) {
          const i = pending.pop()!;
          if (i % w) visit(i - 1);
          if (i % w !== w - 1) visit(i + 1);
          visit(i - w);
          visit(i + w);
        }
        c.putImageData(bitmap, 0, 0);
        return layer.toDataURL();
      })(),
    );
  return masks.get(index)!;
}
function cut(index: number) {
  const [x, y, w, h] = cells[index] || sheet;
  const el = document.createElement("i");
  el.style.backgroundSize = `${125400 / w}% ${125400 / h}%`;
  el.style.backgroundPosition = `${(x * 100) / (1254 - w)}% ${(y * 100) / (1254 - h)}%`;
  silhouette(index)
    .then(
      (url) => (el.style.mask = "url(" + url + ") center/100% 100% no-repeat"),
    )
    .catch(() => {});
  return el;
}
function scene(id: string, index: number): Scene {
  return {
    screens: id === "cover" ? 2.45 : 1,
    mount({ stage, add, style, text, facts, fit, photo, H, W }) {
      const sky = add(document.createElement("div"));
      sky.dataset.sky = "";
      for (let i = 0; i < 23; i++) {
        const s = document.createElement("i"),
          size = 6 + (i % 5) * 3;
        s.style.cssText = `left:${(i * 47) % 98}%;top:${(i * 29) % 99}%;width:${size}px;height:${size * 1.5}px;opacity:${0.08 + (i % 4) * 0.055}`;
        sky.append(s);
      }
      const width =
        stage.clientWidth - 2 * parseFloat(getComputedStyle(stage).paddingLeft);
      const art = add(document.createElement("div"), true);
      art.dataset.art = id;
      const title = text("title");
      const name = stage.querySelector("h1");
      const doors: HTMLElement[] = [];
      const gems: HTMLElement[] = [];
      let hand: HTMLElement | undefined;
      const plate = cut(index);
      if (id === "cover") {
        fit(name, {
          width: width * 0.97,
          height: H * 0.25,
          max: Math.min(width * 0.2, 96),
        });
        for (const side of [0, 1]) {
          const leaf = add(document.createElement("div"), true);
          leaf.style.cssText = `position:absolute;inset:0;z-index:5;background:var(--paper);clip-path:inset(0 ${side ? 0 : 49.96}% 0 ${side ? 50 : 0}%);transform-origin:${side ? "right" : "left"} center;pointer-events:none;display:grid;place-items:center`;
          const panel = cut(0);
          panel.style.cssText +=
            ";position:absolute;width:min(92%,55svh);aspect-ratio:316/374;background-image:url(/invitation-releases/medianoche/v1/cristal.webp)";
          leaf.append(panel);
          for (const [label, top] of [
            ["El baile de medianoche", "7%"],
            ["Desliza para entrar ↓", "86%"],
          ]) {
            const hint = document.createElement("div");
            hint.textContent = label;
            hint.style.cssText =
              "position:absolute;top:" +
              top +
              ";" +
              (top === "7%"
                ? "font:italic min(8vw,4.4svh) Bodoni"
                : "font-size:17px");
            leaf.append(hint);
          }
          doors.push(leaf);
        }
      }
      if (id === "message") {
        fit(text("text"), {
          width,
          height: H * 0.62,
          max: Math.min(42, W * 0.081),
          min: 16,
        });
        if (photo) {
          const portrait = photo.cloneNode() as HTMLImageElement;
          portrait.style.cssText += ";width:100%;height:100%;object-fit:cover";
          art.append(portrait);
          art.style.order = "-1";
        }
      }
      if (id === "date") {
        style(title, { position: "absolute", clipPath: "inset(100%)" });
        for (const [value, order] of [
          [facts.weekday, -3],
          [facts.day, -2],
          [facts.month + " " + facts.year, -1],
        ] as const) {
          const line = add(document.createElement("div"), true);
          line.textContent = String(value);
          line.style.order = String(order);
          if (order === -2) line.dataset.day = "";
          else
            line.style.cssText += `;font:italic min(11vw,6svh) Bodoni;align-self:${order === -1 ? "flex-end" : "flex-start"}`;
        }
      } else if (id === "colors" && facts.colors?.known.length) {
        const colors = facts.colors.known;
        if (facts.colors.written) style(text("text"), { fontSize: "1em" });
        else
          style(text("text"), {
            position: "absolute",
            clipPath: "inset(100%)",
          });
        art.style.cssText =
          "display:grid;grid-template-columns:repeat(" +
          Math.min(3, colors.length) +
          ",1fr);gap:1em;width:100%;margin-top:2em";
        for (const color of colors) {
          const item = document.createElement("div");
          item.style.cssText =
            "display:grid;justify-items:center;text-transform:capitalize";
          const gem = document.createElement("div");
          gem.dataset.gem = "";
          gem.style.setProperty("--gem", color.hex);
          item.append(gem, color.name);
          art.append(item);
          gems.push(item);
        }
      } else if (id !== "message" || !photo) art.append(plate);
      if (id === "countdown") {
        const span = text("left")!.firstElementChild as HTMLElement;
        style(span, {
          position: "absolute",
          left: "50%",
          transform: "translate(-50%,-50%)",
          zIndex: "1",
          color: "#19255a",
        });
        hand = document.createElement("div");
        hand.style.cssText =
          "position:absolute;inset:18%;border-radius:50%;background:conic-gradient(#be7f41 3deg,transparent 3deg);mask:radial-gradient(circle,transparent 64%,black 65%)";
        art.append(hand);
      }
      if (id === "rsvp") art.style.order = "-1";
      if (!gems.length && id !== "date") {
        const nodes = Array.from(stage.children).filter(
          (n) =>
            n !== art &&
            getComputedStyle(n).position !== "absolute" &&
            getComputedStyle(n).display !== "none",
        );
        const available =
          H * 0.84 -
          nodes.reduce((a, n) => a + n.getBoundingClientRect().height, 0) -
          nodes.length * parseFloat(getComputedStyle(stage).gap);
        const ratio =
          id === "message" && photo?.src?.length
            ? 0.83
            : cells[index][2] / cells[index][3];
        const height = Math.max(
          0,
          Math.min(width / ratio, available, H * (id === "rsvp" ? 0.26 : 0.55)),
        );
        art.style.height = height + "px";
        art.style.width = height * ratio + "px";
        if (height < 30) art.style.display = "none";
        if (id === "countdown") {
          const span = text("left")!.firstElementChild;
          style(span!.querySelector("b"), { fontSize: height * 0.21 + "px" });
          style(span, { top: art.offsetTop + height / 2 + "px" });
        }
      }
      return {
        advance(p) {
          const t =
            id === "cover" ? clamp((p - 0.332) * 2.15) : clamp(p * 1.12);
          sky.style.transform = "translateY(" + (1 - t) * 12 + "%)";
          for (const door of doors)
            for (const hint of door.querySelectorAll("div"))
              hint.style.opacity = String(clamp(1 - 6 * t));
          doors.forEach(
            (d, i) =>
              (d.style.transform = `perspective(${stage.clientWidth * 1.5}px) rotateY(${(i ? -1 : 1) * 90 * t}deg)`),
          );
          if (name) style(name, { opacity: String(clamp(t * 2 - 0.7)) });
          const day = stage.querySelector("[data-day]");
          if (day) style(day, { transform: "scale(" + (0.4 + 0.6 * t) + ")" });
          gems.forEach(
            (g, i) =>
              (g.style.transform =
                "scale(" + clamp(t * 2 - i / gems.length) + ")"),
          );
          const u = id === "countdown" ? 0 : 1 - t;
          art.style.transform =
            id === "transport"
              ? `translateX(${-105 * u}%)`
              : id === "reception"
                ? `perspective(600px) rotateX(${75 * u}deg)`
                : id === "gifts" || id === "note"
                  ? `rotate(${-30 * u}deg) scale(${1 - u * 0.5})`
                  : `translateY(${18 * u}%) scale(${1 - 0.18 * u})`;
          if (id === "dress" || id === "ceremony")
            art.style.clipPath =
              "inset(" +
              (id === "dress"
                ? "-5% -5% " + (u * 105 - 5) + "%"
                : u * 105 - 5 + "% -5% -5%") +
              " -5%)";
        },
        tick(left) {
          if (hand)
            hand.style.transform = "rotate(" + left.seconds * 6 + "deg)";
        },
      };
    },
  };
}
export const scenes: Scenes = {
  cover: scene("cover", 1),
  message: scene("message", 8),
  countdown: scene("countdown", 2),
  date: scene("date", 2),
  ceremony: scene("ceremony", 3),
  reception: scene("reception", 4),
  transport: scene("transport", 5),
  dress: scene("dress", 6),
  colors: scene("colors", 2),
  gifts: scene("gifts", 7),
  note: scene("note", 8),
  rsvp: scene("rsvp", 1),
};
