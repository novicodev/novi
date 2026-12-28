import type { SceneId } from "@/invitations/kit/scenes/facts";
import type { Scene, Scenes } from "@/invitations/kit/scenes/stage";
import { hourAt, sky } from "./mundo/recorrido";

/** A synthetic world to test the skills: the light of the page changes from night to day. Quiet sections hold nothing. */
const under = (id: SceneId, screens: number): Scene => ({
  screens,
  opening: id === "cover" ? 1200 : undefined,
  mount({ facts, W, full, canvas, stage, style }) {
    const c = canvas();
    stage.parentElement!.dataset.rest = String(Math.max(0, screens - 1));
    for (const text of stage.querySelectorAll("h1, h2, p, [data-t=left]")) style(text, { background: "#fffdf8", color: "#2a2530", padding: "0 .4em", borderRadius: "8px" });
    return { advance: (p) => sky(c, W, full, hourAt(facts, id, p)) };
  },
});
export const scenes: Scenes = {
  cover: under("cover", 1), message: under("message", 1.4), date: under("date", 2.4), countdown: under("countdown", 1),
  ceremony: under("ceremony", 1), reception: under("reception", 1.6), transport: under("transport", 1), gallery: under("gallery", 1),
  gifts: under("gifts", 1), rsvp: under("rsvp", 1.3),
};
