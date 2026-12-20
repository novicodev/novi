/**
 * Pure helpers behind the wheel (scroll-snap) date and time pickers.
 * Values stay in the formats the forms already persist: `YYYY-MM-DD` for
 * dates and 24h `HH:MM` for times. The wheels only change how they are picked.
 */

export const MONTH_NAMES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
] as const;

const WEEKDAY_NAMES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"] as const;

export type DateParts = { year: number; month: number; day: number };
export type Period = "am" | "pm";
export type TimeParts = { hour: number; minute: number; period: Period };

const pad = (value: number) => String(value).padStart(2, "0");

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function parseIsoDate(value: string | undefined | null): DateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "");
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

export function composeIsoDate(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(Math.min(day, daysInMonth(year, month)))}`;
}

export function formatLongDate(value: string | undefined | null): string {
  const parts = parseIsoDate(value);
  if (!parts) return "";
  const weekday = WEEKDAY_NAMES[new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay()];
  return `${weekday}, ${parts.day} de ${MONTH_NAMES[parts.month - 1]} de ${parts.year}`;
}

/** One year back and five ahead of `currentYear`, stretched to include `savedYear`. */
export function yearOptions(currentYear: number, savedYear?: number): number[] {
  const start = Math.min(currentYear - 1, savedYear ?? currentYear);
  const end = Math.max(currentYear + 5, savedYear ?? currentYear);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

export function parseTime(value: string | undefined | null): TimeParts | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value ?? "");
  if (!match) return null;
  const hours = Number(match[1]);
  return { hour: hours % 12 === 0 ? 12 : hours % 12, minute: Number(match[2]), period: hours < 12 ? "am" : "pm" };
}

export function composeTime(hour: number, minute: number, period: Period): string {
  const hours = (hour % 12) + (period === "pm" ? 12 : 0);
  return `${pad(hours)}:${pad(minute)}`;
}

export function minuteOptions(savedMinute?: number): number[] {
  const steps = Array.from({ length: 12 }, (_, index) => index * 5);
  if (savedMinute === undefined || steps.includes(savedMinute)) return steps;
  return [...steps, savedMinute].sort((a, b) => a - b);
}

export function formatShortTime(value: string | undefined | null): string {
  const parts = parseTime(value);
  if (!parts) return "";
  return `${parts.hour}:${pad(parts.minute)} ${parts.period === "am" ? "a. m." : "p. m."}`;
}
