"use client";

import type { ReactNode } from "react";
import { trackContact } from "./pixel";

/** Public WhatsApp link. Each click is a Meta Contact, and only with advertising consent. */
export function WhatsAppContactLink({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  return <a href={href} className={className} onClick={() => trackContact(crypto.randomUUID())} target="_blank" rel="noopener noreferrer">{children}<span className="sr-only"> (abre en otra pestaña)</span></a>;
}
