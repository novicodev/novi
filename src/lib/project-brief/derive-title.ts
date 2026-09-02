type BriefTitleAnswers = Record<string, unknown>;

const EVENT_LABELS: Record<string, string> = {
  boda: "Boda",
  cumpleanos: "Cumpleaños",
  xv: "XV años",
  otro: "Evento",
};

/**
 * Creates the internal brief title from data already captured in the event
 * intake. This keeps an operational reference without asking the client to
 * name their own invitation.
 */
export function deriveBriefTitle(eventType: string, answers: BriefTitleAnswers): string {
  const label = EVENT_LABELS[eventType] ?? EVENT_LABELS.otro;
  const protagonists = [answers.coupleNames, answers.celebrant]
    .find((value): value is string => typeof value === "string" && value.trim().length > 0)
    ?.trim();

  return (protagonists ? `${label} de ${protagonists}` : label).slice(0, 200);
}
