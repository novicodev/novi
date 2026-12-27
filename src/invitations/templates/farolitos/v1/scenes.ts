import type { Scene, SceneContext, Scenes } from "@/invitations/kit/scenes/stage";

const random = (seed: number) => { const x = Math.sin(seed * 127.1) * 43758.5; return x - Math.floor(x); };
const ease = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

/** A paper lantern with its light, from off (0) to lit (1). */
function lantern(c: CanvasRenderingContext2D, x: number, y: number, r: number, light: number, tone = "#ffb347") {
  if (light > 0) {
    const glow = c.createRadialGradient(x, y, 0, x, y, r * 3);
    glow.addColorStop(0, `rgba(255,196,107,${0.45 * light})`); glow.addColorStop(1, "rgba(255,196,107,0)");
    c.fillStyle = glow; c.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
  }
  c.save(); c.translate(x, y);
  c.fillStyle = "#2b3a5c"; c.beginPath(); c.ellipse(0, 0, r, r * 1.2, 0, 0, 7); c.fill();
  c.globalAlpha = light; c.fillStyle = tone; c.beginPath(); c.ellipse(0, 0, r, r * 1.2, 0, 0, 7); c.fill();
  c.globalAlpha = 0.35; c.strokeStyle = "#14203a"; c.lineWidth = Math.max(0.7, r * 0.05);
  for (const k of [0.35, 0.72]) { c.beginPath(); c.ellipse(0, 0, r * k, r * 1.2, 0, 0, 7); c.stroke(); }
  c.globalAlpha = 1; c.fillStyle = "#0c1527"; c.fillRect(-r * 0.35, -r * 1.32, r * 0.7, r * 0.18); c.fillRect(-r * 0.35, r * 1.14, r * 0.7, r * 0.18);
  c.restore();
}
/** Lanterns on both edges, away from the texts; each section hangs them in a different place. */
const hung = (seed: number): Scene => ({
  screens: 1.4,
  mount({ W, full, canvas }) {
    const c = canvas(), r = Math.min(26, W * 0.05);
    return { advance(p) {
      c.clearRect(0, 0, W, full);
      for (let i = 0; i < 6; i++) {
        const x = i % 2 ? W - r * (0.5 + random(seed + i)) : r * (0.5 + random(seed + i)), y = full * (0.06 + 0.16 * i + 0.04 * random(seed * 3 + i));
        c.strokeStyle = "rgba(253,241,220,.35)"; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y - r * 1.3); c.lineTo(x, y - r * 3); c.stroke();
        lantern(c, x, y, r, ease(p * 2.2 - i * 0.18), i % 3 ? "#ffb347" : "#f27d72");
      }
    } };
  },
});
const cover: Scene = {
  opening: 4200,
  mount({ stage, W, H, full, canvas, style, fit, text }) {
    const c = canvas(), name = stage.querySelector("h1")!, wide = Math.min(W * 0.84, 760);
    style(name, { position: "absolute", top: `${H * 0.52}px`, left: "50%", transform: "translateX(-50%)", width: `${wide}px` });
    fit(name, { width: wide, height: H * 0.24, max: Math.min(110, W * 0.24), min: 30 });
    for (const [key, y] of [["kicker", 0.45], ["date", 0.8], ["guest", 0.86]] as const) style(text(key), { position: "absolute", top: `${H * y}px`, left: "0", right: "0", maxWidth: "none" });
    const spots = Array.from({ length: 15 }, (_, i) => ({ x: W * (0.06 + 0.88 * random(i + 1)), y: full * (0.05 + 0.34 * random(i + 40)), r: Math.min(W, 700) * (0.03 + 0.04 * random(i + 80)) })).sort((a, b) => a.r - b.r);
    return { advance(p) {
      c.clearRect(0, 0, W, full);
      const sky = c.createLinearGradient(0, 0, 0, full); sky.addColorStop(0, "#0e1830"); sky.addColorStop(1, "#263a62"); c.fillStyle = sky; c.fillRect(0, 0, W, full);
      spots.forEach(({ x, y, r }, i) => lantern(c, x, y + (1 - ease(p * 1.6 - i * 0.03)) * full * 0.5, r, ease(p * 2 - i * 0.06), i % 4 ? "#ffb347" : "#f27d72"));
      name.style.opacity = String(ease(p * 2 - 0.8));
    } };
  },
};
const countdown: Scene = {
  screens: 1.6,
  mount({ W, H, full, canvas }: SceneContext) {
    const c = canvas(), R = Math.min(W * 0.43, H * 0.4);
    let lit = 0, progress = 0;
    const draw = () => { c.clearRect(0, 0, W, full); for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2 - Math.PI / 2; lantern(c, W / 2 + Math.cos(a) * R, H / 2 + Math.sin(a) * R, R * 0.035, i < lit ? ease(progress * 3 - i / 60) : 0); } };
    return { advance(p) { progress = p; draw(); }, tick(left) { lit = 60 - left.seconds; draw(); } };
  },
};
/** Envelopes rise tied to lanterns. */
const gifts: Scene = {
  screens: 2,
  mount({ facts, W, full, canvas }) {
    const c = canvas(), r = Math.min(24, W * 0.05), envelopes = facts.gifts?.mode === "cash_envelopes";
    return { advance(p) {
      c.clearRect(0, 0, W, full);
      for (let i = 0; i < 8; i++) {
        const side = i % 2 ? W - r * 1.3 : r * 1.3, y = full * (1.1 - ease(p * 1.5 - i * 0.06) * (0.2 + 0.12 * i));
        lantern(c, side, y, r, 1); c.fillStyle = envelopes ? "#fdf1dc" : "#f27d72"; c.fillRect(side - r * 0.8, y + r * 1.6, r * 1.6, envelopes ? r : r * 1.4);
        c.strokeStyle = "#14203a"; c.beginPath(); c.moveTo(side - r * 0.8, y + r * 1.6); c.lineTo(side, y + r * 2.2); c.lineTo(side + r * 0.8, y + r * 1.6); c.stroke();
      }
    } };
  },
};
const rsvp: Scene = {
  screens: 1,
  mount({ W, full, canvas }) {
    const c = canvas();
    let coming = false, progress = 0;
    const draw = () => { c.clearRect(0, 0, W, full); for (let i = 0; i < 12; i++) lantern(c, W * ((i + 0.5) / 12), full * (0.05 + 0.02 * random(i)), W * 0.028, coming ? 1 : ease(progress * 2 - 0.5) * 0.35); };
    return { advance(p) { progress = p; draw(); }, reply(answer) { coming = answer.coming; draw(); } };
  },
};
export const scenes: Scenes = { cover, countdown, gifts, rsvp, message: hung(1), date: hung(2), ceremony: hung(3), reception: hung(4), transport: hung(5), dress: hung(6), colors: hung(7), note: hung(8) };
