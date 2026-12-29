import type { WeddingFacts, WeddingSceneId } from "@/invitations/kit/scenes/wedding";

const clamp = (value: number, high: number) => Math.min(high, Math.max(0, value));
/** Long answers hold their sheet for longer, so that there is time to read them. */
const reading = (letters: number, free: number) => clamp((letters - free) / 620, 1.6);
/** How many screens each sheet waits, already in place, before the next one comes over it. */
const HOLD: Record<WeddingSceneId, (facts: WeddingFacts) => number> = {
  cover: () => 0.45,
  message: (facts) => 0.45 + reading(facts.message.length + facts.hosts.length * 1.2, facts.portrait ? 240 : 420),
  story: (facts) => 0.5 + reading(facts.story.length, 420),
  date: () => 0.5,
  ceremony: () => 0.45,
  reception: () => 0.45,
  gallery: (facts) => 0.55 + 0.05 * facts.gallery.length,
  dress: (facts) => 0.5 + 0.05 * Math.max(0, (facts.colors?.known.length ?? 0) - 6),
  gifts: (facts) => 0.6 + reading(facts.gifts?.details.length ?? 0, 420),
  note: (facts) => 0.45 + reading(facts.note.length, 380),
  rsvp: () => 0.35,
};
export const holdOf = (id: WeddingSceneId, facts: WeddingFacts) => HOLD[id](facts);
/** Where each section has said everything and the next one has not covered it yet, in screens. */
export const restOf = (id: WeddingSceneId, facts: WeddingFacts) => (HOLD[id](facts) - 0.05).toFixed(2);
