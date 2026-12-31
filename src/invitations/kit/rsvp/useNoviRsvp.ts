"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getNoviRsvpState, submitNoviRsvp, type NoviRsvpState } from "@/lib/guest-rsvp/novi-rsvp";
import { isTokenShape } from "@/lib/guest-rsvp/token-validation";

/** What the guest reads once their answer is saved. */
export const SAVED = { confirmed: "Tu asistencia está confirmada. ¡Te esperamos!", declined: "Registramos que no podrás asistir. Gracias por avisarnos." };

/** Mounted per token + slug by NoviRsvp; identity/state never cross contexts. */
export function useNoviRsvp(slug: string, token: string) {
  const [guest, setGuest] = useState<NoviRsvpState | null>(null);
  const [phase, setPhase] = useState<"loading" | "ready" | "saving" | "invalid" | "error">(isTokenShape(token) ? "loading" : "invalid");
  const [message, setMessage] = useState("");
  const mounted = useRef(false);
  const busy = useRef(false);
  const request = useRef(0);

  const load = useCallback(async () => {
    const id = ++request.current;
    if (!isTokenShape(token)) return;
    try {
      const result = await getNoviRsvpState(createClient(), token, slug);
      if (!mounted.current || request.current !== id) return;
      setGuest(result);
      setPhase(result ? "ready" : "invalid");
    } catch {
      if (mounted.current && request.current === id) setPhase("error");
    }
  }, [slug, token]);
  useEffect(() => {
    mounted.current = true;
    // Start the external request after the subscription is installed.
    const start = Promise.resolve().then(() => { if (mounted.current) return load(); });
    void start;
    return () => { mounted.current = false; };
  }, [load]);

  async function respond(status: "confirmed" | "declined") {
    if (!guest || phase !== "ready" || busy.current) return;
    busy.current = true;
    setPhase("saving");
    setMessage("");
    try {
      const persisted = await submitNoviRsvp(createClient(), token, slug, status);
      if (!mounted.current) return;
      if (!persisted) throw new Error("Response unavailable");
      setGuest(current => current ? { ...current, status: persisted } : null);
      setMessage(persisted === "confirmed" ? SAVED.confirmed : SAVED.declined);
    } catch {
      if (mounted.current) setMessage("No fue posible guardar tu respuesta. Puedes intentarlo de nuevo.");
    } finally {
      busy.current = false;
      if (mounted.current) setPhase("ready");
    }
  }
  return { guest, phase, message, reload: () => { setPhase(isTokenShape(token) ? "loading" : "invalid"); setMessage(""); void load(); }, respond };
}
