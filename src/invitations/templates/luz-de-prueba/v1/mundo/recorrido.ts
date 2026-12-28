import { sceneOrder, type Facts, type SceneId } from "@/invitations/kit/scenes/facts";
import { order } from "../copy";
import { mix } from "./partes/color";

/** Where the whole journey is, from 0 (night) to 1 (day), while a section is at `p`. */
export function hourAt(facts: Facts, id: SceneId, p: number) {
  const route = sceneOrder(facts, order);
  return (route.indexOf(id) + p) / route.length;
}
/** The same sky for every section: the end of one is the beginning of the next. */
export function sky(c: CanvasRenderingContext2D, W: number, full: number, hour: number) {
  c.fillStyle = mix("#1b1838", "#f6d9a8", hour); c.fillRect(0, 0, W, full);
  c.fillStyle = mix("#f4e9c9", "#fffaf0", hour); c.beginPath(); c.arc(W * (0.15 + 0.7 * hour), full * (0.82 - 0.5 * Math.sin(hour * Math.PI)), W * 0.11, 0, Math.PI * 2); c.fill();
}
