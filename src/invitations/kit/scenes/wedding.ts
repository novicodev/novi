import type { StoryFigureId } from "@/lib/onboarding/storyFigures";
import { readFacts, type XvData } from "./facts";

/** What only a wedding answers, as the document keeps it. */
export type WeddingAnswers = { ceremony?: "religious" | "civil"; story?: string; figures?: Array<{ id: StoryFigureId; text?: string }>; children?: "welcome" | "adults_only"; giftRegistryUrl?: string };
/** What a wedding invitation can say: the same document as an XV, plus the answers of the couple. */
export type WeddingData = Omit<XvData, "content"> & { content: Omit<XvData["content"], "transport"> & { wedding?: WeddingAnswers } };

/** Only confirmed answers. Whatever the couple did not answer is null or empty, never a placeholder. */
export function readWeddingFacts(data: WeddingData) {
  const facts = readFacts(data), { ceremony, story, figures, children, giftRegistryUrl } = data.content.wedding ?? {};
  return {
    ...facts,
    /** Which ceremony it is, so a design can tell a chapel from a garden. */
    ceremonyType: facts.ceremony ? ceremony ?? "religious" : null,
    story: story?.trim() ?? "",
    /** What they chose to tell their story with, in their order. Empty in the designs that do not ask for it. */
    figures: (figures ?? []).map(({ id, text }) => ({ id, text: text?.trim() ?? "" })),
    children: children ?? null,
    giftList: facts.gifts?.mode === "external_registry" ? giftRegistryUrl ?? "" : "",
    /** One photo of the couple, when the order has it. */
    portrait: data.assets.some(({ role }) => role === "hero"),
  };
}
export type WeddingFacts = ReturnType<typeof readWeddingFacts>;

/** Every section a complete wedding has. A design may give them another order, not drop one. */
export const WEDDING_SCENES = ["cover", "message", "story", "date", "ceremony", "reception", "gallery", "dress", "gifts", "note", "rsvp"] as const;
export type WeddingSceneId = (typeof WEDDING_SCENES)[number];
/** What was not answered is not in the list, and the next section takes its place. */
export function weddingOrder(facts: WeddingFacts, order: readonly WeddingSceneId[] = WEDDING_SCENES): WeddingSceneId[] {
  const present: Record<WeddingSceneId, unknown> = {
    cover: true, message: facts.message || facts.hosts || facts.portrait, story: facts.story, date: true, ceremony: facts.ceremony, reception: true,
    gallery: facts.gallery.length, dress: facts.dress || facts.colors, gifts: facts.gifts, note: facts.note || facts.children, rsvp: true,
  };
  return order.filter((id) => present[id]);
}
/** The button of each section that opens another page. */
export const weddingLinks = (facts: WeddingFacts): Partial<Record<WeddingSceneId, string>> =>
  ({ ceremony: facts.ceremony?.map, reception: facts.reception.map, gifts: facts.giftList });

/** The couple writes both names in one answer, in the order they want. When it is not clear where one ends, all of it comes in the first. */
export function couple(names: string): { one: string; two: string; joint: string } {
  const match = names.trim().match(/^(.+?)\s+(y|e|&|\+)\s+(.+)$/i);
  return match ? { one: match[1].trim(), joint: match[2], two: match[3].trim() } : { one: names.trim(), joint: "", two: "" };
}
