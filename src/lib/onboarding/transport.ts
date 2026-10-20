import { z } from "zod";
import type { AnswersTree } from "./types";

export function isGoogleMapsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
    return url.hostname === "maps.app.goo.gl" && url.pathname.length > 1
      || url.hostname === "maps.google.com"
      || ["google.com", "www.google.com"].includes(url.hostname) && (url.pathname === "/maps" || url.pathname.startsWith("/maps/"));
  } catch { return false; }
}
const text = (max: number) => z.string().trim().min(1).max(max).refine((value) => !/[<>]/.test(value));
export const OrganizedTransportSchema = z.object({
  meetingPoint: z.object({ name: text(200), address: text(300).optional(), mapsUrl: z.string().max(500).refine(isGoogleMapsUrl, "Usa un enlace de Google Maps https válido") }).strict(),
  departureAt: z.iso.datetime({ offset: true }),
  instructions: text(500).optional(),
}).strict();
export type OrganizedTransport = z.infer<typeof OrganizedTransportSchema>;

/** No date/time inferred from the celebration. Disabled branches never leak stale answers. */
export function resolveOrganizedTransport(answers: AnswersTree) {
  if (answers.hasOrganizedTransport !== "yes") return { ok: true as const, data: undefined };
  const date = z.iso.date().safeParse(answers.transportDepartureDate);
  const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).safeParse(answers.transportDepartureTime);
  const parsed = OrganizedTransportSchema.safeParse({
    meetingPoint: { name: answers.transportMeetingPoint, address: typeof answers.transportAddress === "string" && !answers.transportAddress.trim() ? undefined : answers.transportAddress, mapsUrl: answers.transportMapsUrl },
    departureAt: date.success && time.success ? `${date.data}T${time.data}:00-05:00` : "",
    ...(answers.transportInstructions ? { instructions: answers.transportInstructions } : {}),
  });
  return parsed.success ? { ok: true as const, data: parsed.data } : { ok: false as const, error: parsed.error };
}
