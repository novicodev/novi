const HOURS = ["las doce", "la una", "las dos", "las tres", "las cuatro", "las cinco", "las seis", "las siete", "las ocho", "las nueve", "las diez", "las once"];
const MINUTES: Record<number, string> = { 0: "", 15: " y cuarto", 30: " y media" };

export type ClockReading = {
  /** Final angles, measured clockwise from twelve. */
  hourAngle: number;
  /** Includes one full turn per elapsed hour, so both hands travel together. */
  minuteAngle: number;
  /** Null when the hour has no natural spoken form ("7:20"). */
  phrase: string | null;
};

/** The clock scene is driven by the confirmed local hour, never by the visitor's clock. */
export function readClock(startsAt: string, timeZone: string): ClockReading {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(startsAt));
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value);
  const hour = part("hour") % 12;
  const minute = part("minute");
  return {
    hourAngle: hour * 30 + minute / 2,
    minuteAngle: hour * 360 + minute * 6,
    phrase: minute in MINUTES ? `${HOURS[hour]}${MINUTES[minute]}` : null,
  };
}
