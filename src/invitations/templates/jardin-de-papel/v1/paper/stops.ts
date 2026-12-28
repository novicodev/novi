import { mix } from "./material";
import { sceneOrder, type Facts, type SceneId } from "@/invitations/kit/scenes/facts";
import { order } from "../copy";

/**
 * The invitation is one walk through layers of paper. Each section is a place
 * where the camera stops; in between it goes through the openings of the
 * layers. This file only has the plan, so the page can use it on the server.
 */
export type StopId = SceneId | "portrait";
export type Theme = { sheets: [string, string, string]; light: string; leaves: [string, string, string]; flowers: [FlowerName, FlowerName, FlowerName]; title: string; soft: string; strong: string };
export type FlowerName = "pink" | "orange" | "white" | "cream" | "lilac";

const GREEN: Theme["leaves"] = ["#2b8f74", "#8fcf95", "#5bb28d"];
export const THEMES = {
  yellow: { sheets: ["#ffc163", "#ffd68c", "#ffe9b8"], light: "#fffbe6", leaves: GREEN, flowers: ["pink", "orange", "white"], title: "#8a3a08", soft: "#6b3f17", strong: "#a3124a" },
  pink: { sheets: ["#f0598c", "#f98fb1", "#ffc0d1"], light: "#fff0e6", leaves: ["#f29bb6", "#c42a63", "#ffb8cb"], flowers: ["white", "orange", "cream"], title: "#7d0c39", soft: "#6b1236", strong: "#7d0c39" },
  orange: { sheets: ["#ff9b45", "#ffb868", "#ffd596"], light: "#fff7d6", leaves: ["#f7a24a", "#e86a28", "#ffd183"], flowers: ["pink", "white", "lilac"], title: "#8e0f42", soft: "#5e1233", strong: "#8e0f42" },
  blue: { sheets: ["#5fb0dc", "#8ecbe8", "#bbe2f2"], light: "#f3fbf4", leaves: ["#3a8f86", "#7cc48f", "#2c7a9c"], flowers: ["cream", "pink", "white"], title: "#174f7a", soft: "#14405f", strong: "#8c2208" },
  lilac: { sheets: ["#a884dc", "#c3a6ea", "#dcc8f5"], light: "#fdf1f8", leaves: ["#7d58b5", "#a884d6", "#6a49a5"], flowers: ["orange", "cream", "pink"], title: "#3d2270", soft: "#35205c", strong: "#8c1550" },
  sand: { sheets: ["#d9b98a", "#e8cfa6", "#f3e3c6"], light: "#fffaf0", leaves: ["#7f9a6a", "#a9bf8c", "#5f8468"], flowers: ["cream", "white", "orange"], title: "#5b3216", soft: "#5a4028", strong: "#a3124a" },
  teal: { sheets: ["#3fa39a", "#7cc4bb", "#b4dfd8"], light: "#f4fbf3", leaves: ["#1f7a72", "#5fb9a4", "#2c6f8c"], flowers: ["pink", "cream", "white"], title: "#0b4a47", soft: "#0f4542", strong: "#8c1550" },
  green: { sheets: ["#5fb996", "#8fd0ab", "#bde5c4"], light: "#f8fbdc", leaves: GREEN, flowers: ["pink", "orange", "lilac"], title: "#4b2d80", soft: "#3b2369", strong: "#4b2d80" },
} satisfies Record<string, Theme>;

/** What surrounds each stop, and how many screens of scroll the camera stays there. No two neighbors share a color, whatever is missing. */
const PLAN: Record<StopId, { theme: keyof typeof THEMES; stay: number }> = {
  cover: { theme: "yellow", stay: 0.12 }, portrait: { theme: "teal", stay: 0.5 }, message: { theme: "pink", stay: 0.45 }, countdown: { theme: "orange", stay: 0.8 }, date: { theme: "blue", stay: 0.9 }, ceremony: { theme: "yellow", stay: 0.8 }, reception: { theme: "lilac", stay: 0.95 },
  transport: { theme: "blue", stay: 0.9 }, gallery: { theme: "teal", stay: 1.1 }, dress: { theme: "pink", stay: 0.7 }, colors: { theme: "sand", stay: 0.7 }, gifts: { theme: "green", stay: 1.2 }, note: { theme: "orange", stay: 0.45 }, rsvp: { theme: "yellow", stay: 0.5 },
};
/** Screens of scroll to leave a stop and to reach the next one, and how far each section lies under the one before. */
export const LEAVE = 0.55, ARRIVE = 0.7, SPARE = 0.6;
export const stayOf = (id: StopId) => PLAN[id].stay;
export const themeOf = (id: StopId): Theme => THEMES[PLAN[id].theme];

/** The color seen behind a stop: its nearest sheet, through the air there is up to it. */
export const airOf = ({ sheets, light }: Theme) => mix(sheets[0], light, 0.44);

/** Every stop of an order. The portrait belongs to the cover's section. */
export function stopsOf(facts: Facts, portrait: boolean): StopId[] {
  return sceneOrder(facts, order).flatMap((id): StopId[] => (id === "cover" && portrait ? ["cover", "portrait"] : [id]));
}
/** Where a section is complete, in screens from its start: its art is finished and the camera has not left yet. */
export const restOf = (id: SceneId) => (id === "cover" ? 0 : ARRIVE + stayOf(id) * 0.97);
