import type { WeddingFacts } from "@/invitations/kit/scenes/wedding";
import type { SectionId } from "./copy";

/** Long answers hold their section for longer, so that there is time to read them. */
const reading = (letters: number, free: number) => Math.min(1.6, Math.max(0, (letters - free) / 620));
/** Screens of scroll each section takes, its own one included. */
const SCREENS: Record<SectionId, (facts: WeddingFacts) => number> = {
  cover: () => 1.9,
  message: (facts) => 1.6 + reading(facts.message.length + facts.hosts.length, 300),
  story: (facts) => 1.6 + reading(facts.story.length, 300),
  figures: () => 1.9,
  gallery: (facts) => 1.7 + 0.03 * facts.gallery.length,
  date: () => 2.1,
  ceremony: () => 2.1,
  reception: () => 1.9,
  dress: () => 1.8,
  gifts: (facts) => 1.6 + reading(facts.gifts?.details.length ?? 0, 240),
  note: (facts) => 1.6 + reading(facts.note.length, 240),
  rsvp: () => 2.3,
};
export const screensOf = (id: SectionId, facts: WeddingFacts) => SCREENS[id](facts);
/** Where each section has said everything and the next one has not come in yet, in screens. */
export const restOf = (id: SectionId, facts: WeddingFacts) => (SCREENS[id](facts) - 1.04).toFixed(2);
