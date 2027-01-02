/** Apart from the engine, because the forms need only this and are downloaded with the page. */
export const REPLY_EVENT = "invitation:reply";
/** `settled`: it was already answered, so the scene shows how it ended without playing it again. */


const answers = new WeakMap                ();

/** Tells the scene of the page who is coming. It is kept for the scenes that have not arrived yet. */
export function sendReply(from                , reply       ) {
  const root = from?.closest("main");
  if (!from || !root) return;
  answers.set(root, { ...reply, settled: true });
  from.dispatchEvent(new CustomEvent       (REPLY_EVENT, { bubbles: true, detail: reply }));
}
export const lastReply = (root         )               => answers.get(root) ?? null;
/** Whether the design is showing its scenes: on a very short screen the page is only read. */
export const isStaged = (from                )          => Boolean(from?.closest("[data-live], [data-sewn]"));
