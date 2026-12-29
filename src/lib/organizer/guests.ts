import { GuestInputSchema, GuestStatusSchema } from "@/lib/guest-rsvp/schemas";
import type { GuestRow, GuestTreatment, GuestStatus } from "@/lib/guest-rsvp/types";
import { buildRsvpLinkForImplementation } from "@/lib/guest-rsvp/build-rsvp-link";
import type { OrganizerRsvpLinkConfig } from "@/lib/actions/organizer-accounts";

export type OrganizerGuest = Pick<
  GuestRow,
  "id" | "name" | "phone" | "cupos" | "treatment" | "status" | "token"
>;
export type StatusFilter = GuestStatus | "all";
export type GuestDraft = {
  name: string;
  phone: string;
  countryCode: string;
  cupos: string;
  treatment: GuestTreatment | "";
  status: GuestStatus;
};
export type GuestFieldErrors = Partial<Record<keyof GuestDraft, string>>;
export const STATUS_LABELS: Record<GuestStatus, string> = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  declined: "No asistirá",
};
export const TREATMENT_LABELS: Record<string, string> = {
  a: "Querida",
  d: "Querido",
  fam: "Familia",
  grupo: "Grupo",
};
export const PHONE_COUNTRIES = [
  { code: "57", label: "Colombia (+57)" },
  { code: "52", label: "México (+52)" },
  { code: "1", label: "Estados Unidos / Canadá (+1)" },
  { code: "34", label: "España (+34)" },
  { code: "58", label: "Venezuela (+58)" },
  { code: "593", label: "Ecuador (+593)" },
  { code: "51", label: "Perú (+51)" },
  { code: "54", label: "Argentina (+54)" },
  { code: "56", label: "Chile (+56)" },
  { code: "55", label: "Brasil (+55)" },
  { code: "507", label: "Panamá (+507)" },
  { code: "", label: "Otro / número internacional" },
] as const;

export const emptyGuestDraft = (): GuestDraft => ({
  name: "",
  phone: "",
  countryCode: "57",
  cupos: "1",
  treatment: "",
  status: "pending",
});

/** Require an explicit country prefix. Never infer a country for a legacy local number. */
export function whatsappDigits(phone: string | null | undefined): string | null {
  const raw = phone?.trim();
  if (!raw || !/^(?:\+|00)[\d\s().-]+$/.test(raw)) return null;
  const allDigits = raw.replace(/\D/g, "");
  const digits = raw.startsWith("00") ? allDigits.slice(2) : allDigits;
  return /^[1-9]\d{6,14}$/.test(digits) ? digits : null;
}

export function guestDraft(guest: OrganizerGuest): GuestDraft {
  const digits = whatsappDigits(guest.phone);
  const country = digits
    ? [...PHONE_COUNTRIES]
        .filter((item) => item.code)
        .sort((a, b) => b.code.length - a.code.length)
        .find((item) => digits.startsWith(item.code))
    : null;
  return {
    name: guest.name,
    phone: country ? digits!.slice(country.code.length) : (guest.phone ?? ""),
    countryCode: country?.code ?? "",
    cupos: String(guest.cupos),
    treatment: (guest.treatment && Object.hasOwn(TREATMENT_LABELS, guest.treatment)
      ? guest.treatment
      : "") as GuestDraft["treatment"],
    status: guest.status,
  };
}

export function parseGuestDraft(draft: GuestDraft, original?: OrganizerGuest) {
  const errors: GuestFieldErrors = {};
  let phone: string | null = null;
  if (draft.phone.trim()) {
    const initial = original ? guestDraft(original) : null;
    if (
      original &&
      initial &&
      draft.phone === initial.phone &&
      draft.countryCode === initial.countryCode
    ) {
      phone = original.phone;
    } else {
      const raw = draft.phone.trim();
      const full = /^(\+|00)/.test(raw)
        ? raw
        : draft.countryCode
          ? `+${draft.countryCode} ${raw}`
          : raw;
      const digits = whatsappDigits(full);
      if (!digits)
        errors.phone = "Revisa el número y su indicativo. También puedes pegarlo completo con +.";
      else phone = `+${digits}`;
    }
  }
  const parsed = GuestInputSchema.safeParse({
    name: draft.name,
    phone,
    cupos: draft.cupos.trim() ? Number(draft.cupos) : NaN,
    treatment: draft.treatment || null,
  });
  if (!parsed.success)
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as keyof GuestDraft;
      errors[field] ??=
        field === "cupos" ? "Indica un número entero entre 1 y 999." : issue.message;
    }
  const status = GuestStatusSchema.safeParse(draft.status);
  if (!status.success) errors.status = "Selecciona una respuesta válida.";
  if (!parsed.success || !status.success || Object.keys(errors).length)
    return { success: false as const, errors };
  return {
    success: true as const,
    data: {
      ...parsed.data,
      phone: parsed.data.phone ?? null,
      treatment: parsed.data.treatment ?? null,
      status: status.data,
    },
  };
}

export function searchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}
export function filterGuests(
  guests: OrganizerGuest[],
  query: string,
  status: StatusFilter,
): OrganizerGuest[] {
  const words = searchText(query).trim().split(/\s+/).filter(Boolean);
  const phoneQuery = query.replace(/\D/g, "");
  return guests.filter((guest) => {
    if (status !== "all" && guest.status !== status) return false;
    const searchable = searchText(`${guest.name} ${guest.phone ?? ""}`);
    return (
      words.every((word) => searchable.includes(word)) ||
      (phoneQuery.length > 0 &&
        /^[\d\s+().-]+$/.test(query) &&
        (guest.phone ?? "").replace(/\D/g, "").includes(phoneQuery))
    );
  });
}
export function summarizeGuests(guests: OrganizerGuest[]) {
  return guests.reduce(
    (summary, guest) => {
      summary.total++;
      summary.seats += guest.cupos;
      summary[guest.status]++;
      summary.people[guest.status] += guest.cupos;
      return summary;
    },
    {
      total: 0,
      seats: 0,
      pending: 0,
      confirmed: 0,
      declined: 0,
      /** The seats of each answer: how many people come, not how many invitations. */
      people: { pending: 0, confirmed: 0, declined: 0 },
    },
  );
}
export function whatsappUrl(phone: string | null | undefined, message?: string): string | null {
  const digits = whatsappDigits(phone);
  if (!digits) return null;
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}
/** A couple, a family or a group is spoken to in plural. */
export const isPlural = (guest: Pick<OrganizerGuest, "cupos" | "treatment">): boolean =>
  guest.cupos > 1 || guest.treatment === "fam" || guest.treatment === "grupo";
export function invitationMessage(
  name: string,
  eventName: string | null | undefined,
  link: string,
  plural = false,
): string {
  const event = eventName ? ` para ${eventName}` : "";
  return plural
    ? `Hola, ${name}. Les compartimos su invitación${event}:\n${link}\nPueden confirmar su asistencia desde ese enlace.`
    : `Hola, ${name}. Te compartimos tu invitación${event}:\n${link}\nPuedes confirmar tu asistencia desde ese enlace.`;
}
export function reminderMessage(
  name: string,
  eventName: string | null | undefined,
  link: string,
  plural = false,
): string {
  const event = eventName ? ` en ${eventName}` : "";
  return plural
    ? `Hola, ${name}. ¿Nos confirman si pueden acompañarnos${event}? Pueden responder desde su invitación:\n${link}\n¡Gracias!`
    : `Hola, ${name}. ¿Nos confirmas si puedes acompañarnos${event}? Puedes responder desde tu invitación:\n${link}\n¡Gracias!`;
}
export function sortGuests(guests: OrganizerGuest[]): OrganizerGuest[] {
  return [...guests].sort((a, b) =>
    a.name.localeCompare(b.name, "es", { sensitivity: "base", numeric: true }),
  );
}
export function invitationUrl(
  config: OrganizerRsvpLinkConfig | null,
  accountSlug: string,
  token: string,
): string | null {
  if (!config || config.slug !== accountSlug) return null;
  try {
    const link = buildRsvpLinkForImplementation(config.fallbackSiteUrl, config.slug, token, {
      deployment_ref: config.deploymentRef,
      route_ref: config.routeRef,
    });
    return ["http:", "https:"].includes(new URL(link).protocol) ? link : null;
  } catch {
    return null;
  }
}
export function guestWriteError(
  error: { code?: string; message?: string } | null,
  fallback: string,
): string {
  if (error?.code === "42501")
    return "Tu acceso no permite esta operación. Revisa la sesión o contacta al equipo de Novi.";
  if (error?.code === "PGRST301" || error?.code === "PGRST302")
    return "Tu sesión venció. Vuelve a entrar; conserva los datos antes de salir.";
  return fallback;
}

/** RLS can hide all rows on a denied SELECT, so verify access before listing. */
export function guestAccessError(allowed: unknown, error: unknown): string | null {
  if (error || typeof allowed !== "boolean") return "No pudimos verificar tu acceso. Revisa la conexión e inténtalo de nuevo; si persiste, contacta al equipo de Novi.";
  if (!allowed) return "La gestión de invitados no está habilitada para este evento. Pide al equipo de Novi que revise la activación, la condición comercial y los permisos. No necesitas desplegar la invitación para crear invitados.";
  return null;
}
