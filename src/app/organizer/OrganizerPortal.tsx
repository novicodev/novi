"use client";

import { FormEvent, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { organizerEmail } from "@/lib/organizer/credentials";
import { buildRsvpLinkForImplementation } from "@/lib/guest-rsvp/build-rsvp-link";
import { getOrganizerRsvpLinkConfig, type OrganizerRsvpLinkConfig } from "@/lib/actions/organizer-accounts";

const TOKEN_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";

type GuestStatus = "pending" | "confirmed" | "declined";
type Treatment = "a" | "d" | "fam" | "grupo" | "";

type Guest = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  cupos: number;
  treatment: Treatment | null;
  status: GuestStatus;
  token: string;
};

type OrganizerAccount = { slug: string; status: "active" | "revoked" };

function generateToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => TOKEN_ALPHABET[byte % TOKEN_ALPHABET.length]).join("");
}

const emptyGuest = () => ({ name: "", email: "", phone: "", cupos: 1, treatment: "" as Treatment });

export function OrganizerPortal({ linkConfig }: { linkConfig: OrganizerRsvpLinkConfig | null }) {
  const [currentLinkConfig, setCurrentLinkConfig] = useState(linkConfig);
  const [account, setAccount] = useState<OrganizerAccount | null>(null);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [loginSlug, setLoginSlug] = useState("");
  const [password, setPassword] = useState("");
  const [draft, setDraft] = useState(emptyGuest);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function loadPortal() {
    setLoading(true);
    setMessage(null);
    const supabase = createClient();
    const { data: authData } = await supabase.auth.getUser();
    if (!authData.user) {
      setAccount(null);
      setGuests([]);
      setLoading(false);
      return;
    }
    const { data: accountData, error: accountError } = await supabase
      .from("organizer_accounts")
      .select("slug, status")
      .eq("user_id", authData.user.id)
      .maybeSingle();
    if (accountError || !accountData) {
      await supabase.auth.signOut();
      setAccount(null);
      setMessage("Esta sesión no tiene acceso a una lista de invitados.");
      setLoading(false);
      return;
    }
    const nextAccount = accountData as OrganizerAccount;
    setAccount(nextAccount);
    setCurrentLinkConfig(await getOrganizerRsvpLinkConfig());
    if (nextAccount.status !== "active") {
      setGuests([]);
      setLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from("guests")
      .select("id, name, email, phone, cupos, treatment, status, token")
      .eq("slug", nextAccount.slug)
      .order("created_at", { ascending: true });
    if (error) setMessage("No fue posible cargar la lista. Inténtalo de nuevo.");
    setGuests((data ?? []) as Guest[]);
    setLoading(false);
  }

  useEffect(() => {
    // Defer the initial session reconciliation until after the effect commits.
    const timer = window.setTimeout(() => { void loadPortal(); }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    const slug = loginSlug.trim().toLowerCase();
    const { error } = await createClient().auth.signInWithPassword({
      email: organizerEmail(slug),
      password,
    });
    if (error) {
      setMessage("Usuario o contraseña incorrectos.");
      setBusy(false);
      return;
    }
    setPassword("");
    await loadPortal();
    setBusy(false);
  }

  async function signOut() {
    setBusy(true);
    await createClient().auth.signOut();
    setAccount(null);
    setGuests([]);
    setBusy(false);
  }

  async function addGuest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!account) return;
    setBusy(true);
    setMessage(null);
    const { error } = await createClient().from("guests").insert({
      slug: account.slug,
      token: generateToken(),
      name: draft.name.trim(),
      email: draft.email.trim() || null,
      phone: draft.phone.trim() || null,
      cupos: Number(draft.cupos),
      treatment: draft.treatment || null,
      status: "pending",
    });
    if (error) setMessage("No fue posible crear el invitado. Revisa los datos.");
    else {
      setDraft(emptyGuest());
      await loadPortal();
    }
    setBusy(false);
  }

  function changeGuest(id: string, patch: Partial<Guest>) {
    setGuests((current) => current.map((guest) => guest.id === id ? { ...guest, ...patch } : guest));
  }

  async function saveGuest(guest: Guest) {
    setBusy(true);
    setMessage(null);
    const { error } = await createClient()
      .from("guests")
      .update({
        name: guest.name.trim(),
        email: guest.email?.trim() || null,
        phone: guest.phone?.trim() || null,
        cupos: Number(guest.cupos),
        treatment: guest.treatment || null,
        status: guest.status,
      })
      .eq("id", guest.id);
    if (error) setMessage("No fue posible guardar los cambios.");
    else setMessage("Cambios guardados.");
    setBusy(false);
  }

  async function deleteGuest(guest: Guest) {
    if (!window.confirm(`¿Eliminar a ${guest.name}? Esta acción no se puede deshacer.`)) return;
    setBusy(true);
    setMessage(null);
    const { error } = await createClient().from("guests").delete().eq("id", guest.id);
    if (error) setMessage("No fue posible eliminar al invitado.");
    else {
      setGuests((current) => current.filter((currentGuest) => currentGuest.id !== guest.id));
      setMessage("Invitado eliminado.");
    }
    setBusy(false);
  }

  async function copyLink(token: string) {
    try {
      if (!currentLinkConfig) {
        setMessage("No se pudo resolver el enlace RSVP.");
        return;
      }
      const link = buildRsvpLinkForImplementation(
        currentLinkConfig.fallbackSiteUrl,
        currentLinkConfig.slug,
        token,
        { deployment_ref: currentLinkConfig.deploymentRef, route_ref: currentLinkConfig.routeRef },
      );
      await navigator.clipboard.writeText(link);
      setMessage("Enlace RSVP copiado.");
    } catch {
      setMessage("No se pudo copiar el token.");
    }
  }

  if (loading) return <main className="mx-auto max-w-md p-8 text-sm text-zinc-500">Cargando…</main>;

  if (!account) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center p-6">
        <form onSubmit={signIn} className="w-full rounded-2xl border bg-white p-6 shadow-sm dark:bg-zinc-950 dark:border-zinc-800">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-zinc-500">Novi</p>
          <h1 className="mt-2 text-2xl font-semibold">Gestiona tus invitados</h1>
          <p className="mt-2 text-sm text-zinc-500">Usa el usuario y la contraseña entregados por el equipo de Novi.</p>
          <label className="mt-6 block text-sm font-medium">Usuario
            <input value={loginSlug} onChange={(event) => setLoginSlug(event.target.value)} required autoComplete="username" placeholder="mi-invitacion" className="mt-2 w-full rounded-md border px-3 py-2 font-mono font-normal dark:bg-zinc-900 dark:border-zinc-700" />
          </label>
          <label className="mt-4 block text-sm font-medium">Contraseña
            <input value={password} onChange={(event) => setPassword(event.target.value)} required type="password" autoComplete="current-password" className="mt-2 w-full rounded-md border px-3 py-2 font-normal dark:bg-zinc-900 dark:border-zinc-700" />
          </label>
          {message ? <p role="alert" className="mt-4 text-sm text-red-600">{message}</p> : null}
          <button disabled={busy} className="mt-6 w-full rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900">{busy ? "Entrando…" : "Entrar"}</button>
        </form>
      </main>
    );
  }

  if (account.status === "revoked") {
    return <main className="mx-auto max-w-md p-8"><p className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">Este acceso fue revocado. Contacta al equipo de Novi.</p></main>;
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-5 sm:p-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div><p className="text-xs font-medium uppercase tracking-[0.18em] text-zinc-500">Novi · invitados</p><h1 className="mt-1 text-2xl font-semibold">Lista de {account.slug}</h1></div>
        <button type="button" onClick={signOut} disabled={busy} className="self-start rounded-md border px-4 py-2 text-sm">Salir</button>
      </header>
      {message ? <p role="status" className="mt-4 text-sm text-zinc-600">{message}</p> : null}

      <form onSubmit={addGuest} className="mt-6 grid gap-3 rounded-xl border bg-white p-4 dark:bg-zinc-950 dark:border-zinc-800 sm:p-5 md:grid-cols-3">
        <h2 className="md:col-span-3 font-semibold">Añadir invitado</h2>
        <input required value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="Nombre" className="rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700" />
        <input value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.value })} placeholder="Correo (opcional)" type="email" className="rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700" />
        <input value={draft.phone} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} placeholder="Teléfono (opcional)" className="rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700" />
        <input value={draft.cupos} onChange={(event) => setDraft({ ...draft, cupos: Number(event.target.value) })} min="1" max="999" type="number" className="rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700" />
        <select value={draft.treatment} onChange={(event) => setDraft({ ...draft, treatment: event.target.value as Treatment })} className="rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700"><option value="">Tratamiento automático</option><option value="a">Querida</option><option value="d">Querido</option><option value="fam">Familia</option><option value="grupo">Grupo</option></select>
        <button disabled={busy} className="min-h-10 rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900">Añadir</button>
      </form>

      <section className="mt-6 overflow-hidden rounded-xl border bg-white dark:bg-zinc-950 dark:border-zinc-800">
        <div className="space-y-3 p-3 md:hidden">
          {guests.map((guest) => <article key={guest.id} className="space-y-3 rounded-lg border p-3 dark:border-zinc-800">
            <div className="flex items-start justify-between gap-3"><input aria-label="Nombre del invitado" value={guest.name} onChange={(event) => changeGuest(guest.id, { name: event.target.value })} className="min-w-0 flex-1 rounded border px-2 py-2 dark:bg-zinc-900" /><button type="button" onClick={() => deleteGuest(guest)} disabled={busy} className="rounded border border-red-200 px-2 py-2 text-xs text-red-600 disabled:opacity-50">Eliminar</button></div>
            <div className="grid gap-2 sm:grid-cols-2"><input aria-label="Correo" value={guest.email ?? ""} onChange={(event) => changeGuest(guest.id, { email: event.target.value })} placeholder="Correo" className="rounded border px-2 py-2 dark:bg-zinc-900" /><input aria-label="Teléfono" value={guest.phone ?? ""} onChange={(event) => changeGuest(guest.id, { phone: event.target.value })} placeholder="Teléfono" className="rounded border px-2 py-2 dark:bg-zinc-900" /></div>
            <div className="grid grid-cols-2 gap-2"><input aria-label="Cupos" value={guest.cupos} onChange={(event) => changeGuest(guest.id, { cupos: Number(event.target.value) })} min="1" max="999" type="number" className="rounded border px-2 py-2 dark:bg-zinc-900" /><select aria-label="Estado" value={guest.status} onChange={(event) => changeGuest(guest.id, { status: event.target.value as GuestStatus })} className="rounded border px-2 py-2 dark:bg-zinc-900"><option value="pending">Pendiente</option><option value="confirmed">Confirmado</option><option value="declined">Declinado</option></select></div>
            <div className="flex flex-wrap gap-3 text-xs"><button type="button" onClick={() => copyLink(guest.token)} className="underline">Copiar enlace RSVP</button><button type="button" onClick={() => saveGuest(guest)} disabled={busy} className="rounded border px-3 py-2 disabled:opacity-50">Guardar</button></div>
          </article>)}
        </div>
        <div className="hidden overflow-x-auto md:block"><table className="min-w-full text-left text-sm"><thead className="border-b bg-zinc-50 text-zinc-500 dark:bg-zinc-900 dark:border-zinc-800"><tr><th className="p-3">Invitado</th><th className="p-3">Contacto</th><th className="p-3">Cupos</th><th className="p-3">Tratamiento</th><th className="p-3">Estado</th><th className="p-3">RSVP</th><th className="p-3"></th></tr></thead>
          <tbody className="divide-y dark:divide-zinc-800">{guests.map((guest) => <tr key={guest.id}>
            <td className="p-3"><input value={guest.name} onChange={(event) => changeGuest(guest.id, { name: event.target.value })} className="w-40 rounded border px-2 py-1 dark:bg-zinc-900" /></td>
            <td className="p-3"><input value={guest.email ?? ""} onChange={(event) => changeGuest(guest.id, { email: event.target.value })} placeholder="Correo" className="mb-1 block w-40 rounded border px-2 py-1 dark:bg-zinc-900" /><input value={guest.phone ?? ""} onChange={(event) => changeGuest(guest.id, { phone: event.target.value })} placeholder="Teléfono" className="block w-40 rounded border px-2 py-1 dark:bg-zinc-900" /></td>
            <td className="p-3"><input value={guest.cupos} onChange={(event) => changeGuest(guest.id, { cupos: Number(event.target.value) })} min="1" max="999" type="number" className="w-16 rounded border px-2 py-1 dark:bg-zinc-900" /></td>
            <td className="p-3"><select value={guest.treatment ?? ""} onChange={(event) => changeGuest(guest.id, { treatment: event.target.value as Treatment })} className="rounded border px-2 py-1 dark:bg-zinc-900"><option value="">Auto</option><option value="a">Querida</option><option value="d">Querido</option><option value="fam">Familia</option><option value="grupo">Grupo</option></select></td>
            <td className="p-3"><select value={guest.status} onChange={(event) => changeGuest(guest.id, { status: event.target.value as GuestStatus })} className="rounded border px-2 py-1 dark:bg-zinc-900"><option value="pending">Pendiente</option><option value="confirmed">Confirmado</option><option value="declined">Declinado</option></select></td>
            <td className="p-3"><button type="button" onClick={() => copyLink(guest.token)} className="text-xs underline">Copiar enlace</button></td>
            <td className="p-3"><div className="flex gap-2"><button type="button" onClick={() => saveGuest(guest)} disabled={busy} className="rounded border px-2 py-1 text-xs disabled:opacity-50">Guardar</button><button type="button" onClick={() => deleteGuest(guest)} disabled={busy} className="rounded border border-red-200 px-2 py-1 text-xs text-red-600 disabled:opacity-50">Eliminar</button></div></td>
          </tr>)}</tbody>
        </table></div>
        {guests.length === 0 ? <p className="p-6 text-center text-sm text-zinc-500">Aún no hay invitados.</p> : null}
      </section>
    </main>
  );
}
