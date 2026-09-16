"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getNoviRsvpState, submitNoviRsvp, type NoviRsvpState } from "@/lib/guest-rsvp/novi-rsvp";

export function NoviRsvp({ slug }: { slug: string }) {
  const params = useSearchParams();
  const token = params.get("invitacion") ?? "";
  const [state, setState] = useState<NoviRsvpState | null>(null);
  const [message, setMessage] = useState("Cargando tu invitación…");
  useEffect(() => {
    if (!token) return;
    getNoviRsvpState(createClient(), token, slug).then((result) => {
      setState(result);
      setMessage(result ? "" : "No encontramos una invitación personalizada válida.");
    });
  }, [slug, token]);
  async function respond(status: "confirmed" | "declined") {
    if (!token) return;
    const persisted = await submitNoviRsvp(createClient(), token, slug, status);
    if (!persisted) { setMessage("No fue posible guardar tu respuesta."); return; }
    setState((current) => current ? { ...current, status: persisted } : current);
  }
  const displayMessage = token ? message : "Necesitas abrir tu invitación personalizada para confirmar.";
  return <section className="mx-auto max-w-xl px-6 py-12 text-center">
    <h2 className="text-2xl font-semibold">Confirma tu asistencia</h2>
    {state ? <><p className="mt-2 text-sm text-muted-foreground">{state.name} · {state.cupos} cupo{state.cupos === 1 ? "" : "s"}</p><p className="mt-2 text-sm">Estado: {state.status === "confirmed" ? "Asistiré" : state.status === "declined" ? "No asistiré" : "Pendiente"}</p><div className="mt-5 flex justify-center gap-3"><button onClick={() => respond("confirmed")} className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">Asistiré</button><button onClick={() => respond("declined")} className="rounded-md border px-4 py-2 text-sm">No asistiré</button></div></> : <p className="mt-3 text-sm text-muted-foreground">{displayMessage}</p>}
  </section>;
}
