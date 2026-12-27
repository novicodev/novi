import type { Scene, Scenes } from "@/invitations/kit/scenes/stage";

/**
 * Where the design lives. This starter only shows how a scene works: replace
 * all of it. A section without a scene keeps the layout of the readable page.
 */
const cover: Scene = {
  opening: 2400,
  mount({ stage, still, style }) {
    if (still) return;
    const name = stage.querySelector("h1")!;
    return { advance: (p) => style(name, { opacity: String(p) }) };
  },
};

const countdown: Scene = {
  screens: 1.6,
  mount({ W, full, canvas }) {
    const c = canvas();
    let seconds = 0, progress = 0;
    const draw = () => {
      c.clearRect(0, 0, W, full);
      c.strokeStyle = "#8a3b52"; c.lineWidth = 3;
      c.beginPath(); c.arc(W / 2, full * 0.44, Math.min(W * 0.4, full * 0.27), -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * progress * (60 - seconds)) / 60); c.stroke();
    };
    return { advance: (p) => { progress = p; draw(); }, tick: (left) => { seconds = left.seconds; draw(); } };
  },
};

export const scenes: Scenes = { cover, countdown };
