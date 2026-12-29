/** Apart from the engine, because the forms need only this and are downloaded with the page. */
export const REPLY_EVENT = "invitation:reply";
/** `settled`: it was already answered, so the scene shows how it ended without playing it again. */
export type Reply = { name: string; coming: boolean; settled?: boolean };

const answers = new WeakMap<Element, Reply>();

/** Tells the scene of the page who is coming. It is kept for the scenes that have not arrived yet. */
export function sendReply(from: Element | null, reply: Reply) {
  const root = from?.closest("main");
  if (!from || !root) return;
  answers.set(root, { ...reply, settled: true });
  from.dispatchEvent(new CustomEvent<Reply>(REPLY_EVENT, { bubbles: true, detail: reply }));
}
export const lastReply = (root: Element): Reply | null => answers.get(root) ?? null;
/** Whether the design is showing its scenes: on a very short screen the page is only read. */
export const isStaged = (from: Element | null): boolean => Boolean(from?.closest("[data-live], [data-sewn]"));
