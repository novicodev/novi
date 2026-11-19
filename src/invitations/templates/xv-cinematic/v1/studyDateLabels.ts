/** View formatting only: timestamps remain the single source of event/moment dates. */
export function studyDateLabels(startsAt: string, timeZone: string) {
  const instant = new Date(startsAt);
  const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-CO", { timeZone, ...options }).format(instant).replace(/\s+/g, " ");
  return {
    day: format({ day: "numeric" }),
    month: format({ month: "long" }),
    year: format({ year: "numeric" }),
    weekday: format({ weekday: "long" }),
    full: format({ day: "numeric", month: "long", year: "numeric" }),
    time: format({ hour: "numeric", minute: "2-digit", hour12: true }),
    clock: format({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
    zone: new Intl.DateTimeFormat("es-CO", { timeZone, timeZoneName: "short" }).formatToParts(instant).find(part => part.type === "timeZoneName")?.value ?? timeZone,
    numeric: [format({ day: "2-digit" }), format({ month: "2-digit" }), format({ year: "numeric" })].join("."),
  };
}
