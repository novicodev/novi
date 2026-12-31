import { sceneOrder, type Facts, type SceneId } from "@/invitations/kit/scenes/facts";
import { order } from "../copy";

/** Where the page stops: every section, and the photograph after the cover. */
export type StopId = SceneId | "portrait";
export type Theme = { back: string; title: string; text: string; strong: string; button: string };
const WINE = "#560c22", CORAL = "#d63631", LIGHT = "#fff4ee";
const onLight = (back: string): Theme => ({ back, title: WINE, text: WINE, strong: "#b3202a", button: WINE }), onDark = (back: string, strong: string, button: string): Theme => ({ back, title: LIGHT, text: LIGHT, strong, button });

/** The color of each stop and how many screens of scroll it stays. No two neighbors share a color, whatever is missing. */
const PLAN: Record<StopId, { theme: Theme; stay: number }> = {
  cover: { theme: onLight("#ffc9bd"), stay: 0.12 }, portrait: { theme: onLight("#ffe9dd"), stay: 0.45 }, message: { theme: onDark(CORAL, "#ffe0c9", WINE), stay: 0.45 }, countdown: { theme: onDark(WINE, "#ff9f8c", CORAL), stay: 0.8 }, date: { theme: onLight("#ffe9dd"), stay: 0.9 },
  ceremony: { theme: onLight("#ffc9bd"), stay: 0.75 }, reception: { theme: onDark(CORAL, "#ffe0c9", WINE), stay: 0.95 }, transport: { theme: onLight("#ffe9dd"), stay: 0.85 }, gallery: { theme: onLight("#ffd8ae"), stay: 0.3 }, dress: { theme: onLight("#ffb199"), stay: 0.65 }, colors: { theme: onLight("#fbd3dc"), stay: 0.65 },
  gifts: { theme: onLight("#ffc9bd"), stay: 1.05 }, note: { theme: onDark("#8e1a35", "#ffc9bd", WINE), stay: 0.45 }, rsvp: { theme: onDark(WINE, "#ffc9bd", CORAL), stay: 0.5 },
};
/** Screens of scroll to leave a stop and to reach the next one, and how far each section lies under the one before. */
export const LEAVE = 0.55, ARRIVE = 0.55, SPARE = 0.6;
/** The gallery stays longer the more photos there are, because they come one by one. */
export const stayOf = (id: StopId, { gallery }: Pick<Facts, "gallery">) => PLAN[id].stay + (id === "gallery" ? gallery.length * 0.42 : 0);
export const themeOf = (id: StopId) => PLAN[id].theme;

/** Every stop of an order. The portrait belongs to the cover's section. */
export function stopsOf(facts: Facts, portrait: boolean): StopId[] {
  return sceneOrder(facts, order).flatMap((id): StopId[] => (id === "cover" && portrait ? ["cover", "portrait"] : [id]));
}
/** Where a section is complete, in screens from its start: its art is finished and nothing has left yet. */
export const restOf = (id: SceneId, facts: Pick<Facts, "gallery">) => (id === "cover" ? 0 : ARRIVE + stayOf(id, facts) * 0.97);
