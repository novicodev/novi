import { formatAddonPrice } from "./addons";
import type { RequestQuote } from "./quote";

export function whatsAppDigits(number: string | undefined): string | undefined {
  const raw = number?.trim();
  if (!raw || !/^\+?[\d\s().-]+$/.test(raw)) return undefined;
  const digits = raw.replace(/\D/g, "");
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : undefined;
}

/** General contact link for public pages; undefined when no valid number is configured. */
export function buildContactWhatsAppUrl(number: string | undefined, message = "Hola, quiero información sobre las invitaciones de Novi."): string | undefined {
  const digits = whatsAppDigits(number);
  if (!digits) return undefined;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/** Only commercial evidence is shared. Contact, notes and private access stay internal. */
export function buildRequestWhatsAppUrl(number: string | undefined, reference: string, quote: RequestQuote | null): string | undefined {
  const digits = whatsAppDigits(number);
  if (!digits) return undefined;
  const message = [
    `Hola, quiero continuar con mi solicitud ${reference}.`,
    `Diseño: ${quote ? `${quote.design.name} · ${quote.variant.name}` : "Por confirmar"}`,
    `Extras: ${quote ? quote.addons.map((addon) => addon.name).join(" · ") || "Sin extras" : "Por confirmar"}`,
    `Total cotizado: ${quote ? `${formatAddonPrice(quote.total)} ${quote.currency}` : "Por confirmar"}`,
  ].join("\n");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
