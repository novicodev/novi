"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Check,
  Download,
  ListPlus,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { organizerEmail } from "@/lib/organizer/credentials";
import {
  getOrganizerRsvpLinkConfig,
  type OrganizerRsvpLinkConfig,
} from "@/lib/actions/organizer-accounts";
import {
  filterGuests,
  summarizeGuests,
  guestWriteError,
  guestAccessError,
  invitationUrl,
  sortGuests,
  type OrganizerGuest,
  type StatusFilter,
} from "@/lib/organizer/guests";
import { guestListCsv } from "@/lib/organizer/guest-list";
import { readShared, saveShared, type SharedLinks } from "@/lib/organizer/shared-links";
import { Wordmark } from "@/components/landing/Wordmark";
import { fraunces } from "@/components/landing/fonts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { GuestEditor, type GuestSaveInput } from "./GuestEditor";
import { GuestPaste, type NewGuest } from "./GuestPaste";
import { GuestRow } from "./GuestRow";
import { GuestSummary } from "./GuestSummary";

const GUEST_COLUMNS = "id, name, phone, cupos, treatment, status, token";
type OrganizerAccount = { slug: string; status: "active" | "revoked" };
type Notice = { kind: "success" | "error"; text: string };
/** "Sin enviar" is what is left to share from this device. */
type ListFilter = StatusFilter | "unsent";
/** Coming back to the page after this long brings the new answers. */
const STALE = 20_000;
const HEADING = "font-[family-name:var(--font-fraunces)] font-[350] tracking-tight";

export function OrganizerPortal({ linkConfig }: { linkConfig: OrganizerRsvpLinkConfig | null }) {
  const [currentLinkConfig, setCurrentLinkConfig] = useState(linkConfig);
  const [account, setAccount] = useState<OrganizerAccount | null>(null);
  const [guests, setGuests] = useState<OrganizerGuest[]>([]);
  const [loginSlug, setLoginSlug] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const operation = useRef(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [listError, setListError] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<ListFilter>("all");
  const [shared, setShared] = useState<SharedLinks>({});
  const [pasting, setPasting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const loadedAt = useRef(0);
  const [editor, setEditor] = useState<{ guest: OrganizerGuest | null } | null>(null);
  const [deleting, setDeleting] = useState<OrganizerGuest | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const addRef = useRef<HTMLButtonElement>(null);

  async function loadPortal() {
    setLoading(true);
    setListError(false);
    try {
      const supabase = createClient();
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) {
        setAccount(null);
        setGuests([]);
        setCurrentLinkConfig(null);
        if (authError && authError.name !== "AuthSessionMissingError")
          setNotice({ kind: "error", text: "No pudimos comprobar tu sesión. Vuelve a entrar." });
        return;
      }
      const { data: accountData, error: accountError } = await supabase
        .from("organizer_accounts")
        .select("slug, status")
        .eq("user_id", authData.user.id)
        .maybeSingle();
      if (accountError) throw accountError;
      if (!accountData) {
        setAccount(null);
        setGuests([]);
        setCurrentLinkConfig(null);
        setNotice({ kind: "error", text: "Esta sesión no tiene acceso a una lista de invitados." });
        return;
      }
      const nextAccount = accountData as OrganizerAccount;
      setAccount(nextAccount);
      setCurrentLinkConfig(null);
      if (nextAccount.status !== "active") {
        setGuests([]);
        return;
      }
      const permission = await supabase.rpc("private_guest_management_allowed", { p_slug: nextAccount.slug });
      const accessError = guestAccessError(permission.data, permission.error);
      if (accessError) {
        setListError(true);
        setNotice({ kind: "error", text: accessError });
        return;
      }
      const { data, error } = await supabase
        .from("guests")
        .select(GUEST_COLUMNS)
        .eq("slug", nextAccount.slug)
        .order("created_at", { ascending: true })
        .abortSignal(AbortSignal.timeout(20000));
      if (error) throw error;
      setGuests((data ?? []) as OrganizerGuest[]);
      setShared(readShared(nextAccount.slug));
      loadedAt.current = Date.now();
      setCurrentLinkConfig(await getOrganizerRsvpLinkConfig());
    } catch {
      setListError(true);
      setNotice({
        kind: "error",
        text: "No pudimos cargar la lista. Revisa la conexión e inténtalo de nuevo.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadPortal();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  /** Brings the answers that arrived without hiding the list. */
  async function refreshGuests(quiet: boolean) {
    if (!account || account.status !== "active" || operation.current) return;
    operation.current = true;
    setRefreshing(true);
    if (!quiet) setNotice(null);
    try {
      const supabase = createClient();
      // RLS hides every row when the access was removed, so an empty answer is not trusted by itself.
      const permission = await supabase.rpc("private_guest_management_allowed", { p_slug: account.slug });
      const accessError = guestAccessError(permission.data, permission.error);
      if (accessError) {
        if (!quiet) setNotice({ kind: "error", text: accessError });
        return;
      }
      const { data, error } = await supabase
        .from("guests")
        .select(GUEST_COLUMNS)
        .eq("slug", account.slug)
        .order("created_at", { ascending: true })
        .abortSignal(AbortSignal.timeout(20000));
      if (error) throw error;
      setGuests((data ?? []) as OrganizerGuest[]);
      loadedAt.current = Date.now();
      if (!currentLinkConfig) setCurrentLinkConfig(await getOrganizerRsvpLinkConfig());
      if (!quiet) setNotice({ kind: "success", text: "Lista actualizada." });
    } catch {
      if (!quiet) setNotice({ kind: "error", text: "No pudimos actualizar la lista. Revisa la conexión e inténtalo de nuevo." });
    } finally {
      operation.current = false;
      setRefreshing(false);
    }
  }
  const comeBack = useRef<() => void>(() => {});
  useEffect(() => {
    comeBack.current = () => {
      if (!editor && !deleting && !pasting && !listError && loadedAt.current && Date.now() - loadedAt.current > STALE) void refreshGuests(true);
    };
  });
  useEffect(() => {
    const visible = () => {
      if (document.visibilityState === "visible") comeBack.current();
    };
    document.addEventListener("visibilitychange", visible);
    return () => document.removeEventListener("visibilitychange", visible);
  }, []);

  function markShared(id: string, sent: boolean) {
    if (!account) return;
    const next = { ...shared };
    if (sent) next[id] = new Date().toISOString();
    else delete next[id];
    setShared(next);
    saveShared(account.slug, next);
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (operation.current) return;
    operation.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const { error } = await createClient().auth.signInWithPassword({
        email: organizerEmail(loginSlug.trim().toLowerCase()),
        password,
      });
      if (error) {
        setNotice({ kind: "error", text: "Usuario o contraseña incorrectos." });
        return;
      }
      setPassword("");
      await loadPortal();
    } catch {
      setNotice({
        kind: "error",
        text: "No pudimos entrar. Revisa la conexión e inténtalo de nuevo.",
      });
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  async function signOut() {
    if (operation.current) return;
    operation.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const { error } = await createClient().auth.signOut();
      if (error) throw error;
      setAccount(null);
      setGuests([]);
      setCurrentLinkConfig(null);
      setEditor(null);
      setQuery("");
      setStatusFilter("all");
    } catch {
      setNotice({ kind: "error", text: "No pudimos cerrar la sesión. Inténtalo de nuevo." });
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  async function saveGuest(data: GuestSaveInput, token: string): Promise<string | null> {
    if (!account || operation.current) return "Espera a que termine la operación actual.";
    operation.current = true;
    setBusy(true);
    const failMessage = "No pudimos guardar. Tus datos siguen aquí; inténtalo de nuevo.";
    try {
      const supabase = createClient();
      const permission = await supabase.rpc("private_guest_management_allowed", { p_slug: account.slug });
      const accessError = guestAccessError(permission.data, permission.error);
      if (accessError) return accessError;
      const changes = {
        name: data.name,
        phone: data.phone ?? null,
        cupos: data.cupos,
        treatment: data.treatment ?? null,
        status: data.status,
      };
      let guestId = editor?.guest?.id;
      // Keep one token for a new draft. A retry after a lost response recovers
      // the committed row instead of minting a duplicate guest.
      if (!guestId) {
        const existing = await supabase
          .from("guests")
          .select("id")
          .eq("slug", account.slug)
          .eq("token", token)
          .abortSignal(AbortSignal.timeout(20000))
          .maybeSingle();
        if (existing.error) return guestWriteError(existing.error, failMessage);
        guestId = existing.data?.id;
      }
      let result;
      if (guestId) {
        result = await supabase
          .from("guests")
          .update(changes)
          .eq("id", guestId)
          .eq("slug", account.slug)
          .select(GUEST_COLUMNS)
          .abortSignal(AbortSignal.timeout(20000))
          .maybeSingle();
      } else {
        result = await supabase
          .from("guests")
          .insert({ ...changes, slug: account.slug, token })
          .select(GUEST_COLUMNS)
          .abortSignal(AbortSignal.timeout(20000))
          .single();
      }
      if (result.error) return guestWriteError(result.error, failMessage);
      if (!result.data)
        return "No se guardaron cambios. El invitado puede haberse eliminado o tu acceso cambió. Actualiza la lista.";
      const saved = result.data as OrganizerGuest;
      setGuests((current) =>
        current.some((guest) => guest.id === saved.id)
          ? current.map((guest) => (guest.id === saved.id ? saved : guest))
          : [...current, saved],
      );
      if (!editor?.guest) {
        setQuery("");
        setStatusFilter("all");
      }
      setNotice({
        kind: "success",
        text: editor?.guest ? "Cambios guardados." : "Invitado añadido.",
      });
      return null;
    } catch {
      return failMessage;
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  async function saveMany(rows: NewGuest[]): Promise<string | null> {
    if (!account || operation.current) return "Espera a que termine la operación actual.";
    operation.current = true;
    setBusy(true);
    const failMessage = "No pudimos guardar la lista. Sigue aquí; inténtalo de nuevo.";
    try {
      const supabase = createClient();
      const permission = await supabase.rpc("private_guest_management_allowed", { p_slug: account.slug });
      const accessError = guestAccessError(permission.data, permission.error);
      if (accessError) return accessError;
      // They go in one statement, all or none. After a lost answer the tokens say which ones were saved.
      const known = new Set<string>();
      for (let from = 0; from < rows.length; from += 100) {
        const saved = await supabase
          .from("guests")
          .select("token")
          .eq("slug", account.slug)
          .in("token", rows.slice(from, from + 100).map(({ token }) => token))
          .abortSignal(AbortSignal.timeout(20000));
        if (saved.error) return guestWriteError(saved.error, failMessage);
        for (const { token } of saved.data) known.add(token);
      }
      const missing = rows.filter(({ token }) => !known.has(token));
      if (missing.length) {
        const { error } = await supabase
          .from("guests")
          .insert(missing.map(({ name, phone, cupos, treatment, token }) => ({ name, phone, cupos, treatment, token, status: "pending", slug: account.slug })))
          .abortSignal(AbortSignal.timeout(30000));
        if (error) return guestWriteError(error, failMessage);
      }
      const { data, error } = await supabase
        .from("guests")
        .select(GUEST_COLUMNS)
        .eq("slug", account.slug)
        .order("created_at", { ascending: true })
        .abortSignal(AbortSignal.timeout(20000));
      if (error) return guestWriteError(error, "Se guardaron, pero no pudimos mostrar la lista. Cierra y actualízala.");
      setGuests((data ?? []) as OrganizerGuest[]);
      setQuery("");
      setStatusFilter("all");
      setNotice({ kind: "success", text: rows.length === 1 ? "Invitado añadido." : `Añadiste ${rows.length} invitados.` });
      return null;
    } catch {
      return failMessage;
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  async function deleteGuest() {
    if (!account || !deleting || operation.current) return;
    operation.current = true;
    setBusy(true);
    setDeleteError(null);
    try {
      const { data, error } = await createClient()
        .from("guests")
        .delete()
        .eq("id", deleting.id)
        .eq("slug", account.slug)
        .select("id")
        .abortSignal(AbortSignal.timeout(20000))
        .maybeSingle();
      if (error) {
        setDeleteError(
          guestWriteError(error, "No pudimos eliminar al invitado. Inténtalo de nuevo."),
        );
        return;
      }
      if (!data) {
        setDeleteError(
          "No se eliminó ningún registro. Actualiza la lista para comprobar el acceso y el estado del invitado.",
        );
        return;
      }
      setGuests((current) => current.filter((guest) => guest.id !== deleting.id));
      setDeleting(null);
      setEditor(null);
      setNotice({ kind: "success", text: "Invitado eliminado." });
      window.requestAnimationFrame(() => addRef.current?.focus());
    } catch {
      setDeleteError("No pudimos eliminar al invitado. Revisa la conexión e inténtalo de nuevo.");
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  async function copyLink(guest: OrganizerGuest, text: string, success: string) {
    try {
      await navigator.clipboard.writeText(text);
      markShared(guest.id, true);
      setNotice({ kind: "success", text: success });
    } catch {
      setNotice({
        kind: "error",
        text: "No pudimos copiar el enlace. Comprueba el permiso del portapapeles e inténtalo de nuevo.",
      });
    }
  }
  /** Without a phone, the sheet of the device lets the host choose the chat. A computer without it copies the message. */
  async function shareInvitation(guest: OrganizerGuest, message: string) {
    if (typeof navigator.share !== "function") {
      await copyLink(guest, message, `Copiamos el mensaje para ${guest.name}. Pégalo en su chat.`);
      return;
    }
    try {
      await navigator.share({ text: message });
      markShared(guest.id, true);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        await copyLink(guest, message, `Copiamos el mensaje para ${guest.name}. Pégalo en su chat.`);
    }
  }
  function downloadList() {
    const url = URL.createObjectURL(new Blob([guestListCsv(sortGuests(guests))], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `invitados-${account?.slug ?? "novi"}.csv`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function openEditor(guest: OrganizerGuest | null, trigger: HTMLElement) {
    triggerRef.current = trigger;
    setNotice(null);
    setEditor({ guest });
  }
  function closeEditor() {
    setEditor(null);
    window.requestAnimationFrame(() => {
      if (triggerRef.current?.isConnected) triggerRef.current.focus();
      else addRef.current?.focus();
    });
  }

  const feedback = notice ? (
    <Alert
      variant={notice.kind === "error" ? "destructive" : "default"}
      role={notice.kind === "error" ? "alert" : "status"}
    >
      {notice.kind === "success" && <Check aria-hidden="true" />}
      <AlertDescription>{notice.text}</AlertDescription>
    </Alert>
  ) : null;

  if (loading)
    return (
      <main
        className={`${fraunces.variable} novi-organizer mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8`}
        aria-busy="true"
        aria-label="Cargando invitados"
      >
        <p role="status" className="text-sm text-muted-foreground">
          Cargando invitados…
        </p>
        <Skeleton className="h-12 w-64" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-60 w-full" />
      </main>
    );

  if (!account)
    return (
      <main className={`${fraunces.variable} novi-organizer mx-auto flex min-h-dvh w-full max-w-md flex-col items-stretch justify-center gap-6 p-6`}>
        <Wordmark className="h-9 w-auto self-center" />
        <Card className="w-full">
          <CardHeader>
            <CardTitle>
              <h1 className={`${HEADING} text-3xl`}>Gestiona tus invitados</h1>
            </CardTitle>
            <CardDescription className="text-base">
              Usa el usuario y la contraseña entregados por el equipo de Novi.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={signIn} className="flex flex-col gap-5">
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="organizer-user">Usuario</FieldLabel>
                  <Input
                    id="organizer-user"
                    className="min-h-11"
                    value={loginSlug}
                    onChange={(event) => setLoginSlug(event.target.value)}
                    required
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="mi-invitacion"
                    disabled={busy}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="organizer-password">Contraseña</FieldLabel>
                  <Input
                    id="organizer-password"
                    className="min-h-11"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    type="password"
                    autoComplete="current-password"
                    disabled={busy}
                  />
                </Field>
              </FieldGroup>
              {feedback}
              {listError && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    void loadPortal();
                  }}
                >
                  Reintentar carga
                </Button>
              )}
              <Button type="submit" disabled={busy} className="min-h-11">
                {busy ? "Entrando…" : "Entrar"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    );

  if (account.status === "revoked")
    return (
      <main className={`${fraunces.variable} novi-organizer mx-auto flex w-full max-w-md flex-col gap-5 p-8`}>
        <Alert variant="destructive">
          <AlertTitle>Acceso revocado</AlertTitle>
          <AlertDescription>Contacta al equipo de Novi para revisar este acceso.</AlertDescription>
        </Alert>
        {feedback}
        <Button variant="outline" onClick={signOut} disabled={busy}>
          Salir
        </Button>
      </main>
    );

  const summary = summarizeGuests(guests);
  const unsent = guests.filter((guest) => guest.status === "pending" && !shared[guest.id]);
  const filtered = sortGuests(
    statusFilter === "unsent" ? filterGuests(unsent, query, "all") : filterGuests(guests, query, statusFilter),
  );
  const eventName = currentLinkConfig?.slug === account.slug ? currentLinkConfig.eventName : null;
  return (
    <main className={`${fraunces.variable} novi-organizer mx-auto flex min-h-dvh w-full max-w-4xl flex-col gap-6 px-4 py-5 sm:px-8 sm:py-8`}>
      <header className="flex flex-col gap-5">
        <div className="flex items-center justify-between gap-4">
          <Wordmark className="h-7 w-auto" />
          <Button type="button" variant="ghost" onClick={signOut} disabled={busy} className="-mr-2.5 min-h-11">
            <LogOut data-icon="inline-start" />
            Salir
          </Button>
        </div>
        <h1 className={`${HEADING} [overflow-wrap:anywhere] text-4xl leading-tight text-balance`}>
          {eventName || "Tus invitados"}
        </h1>
      </header>
      {feedback}
      {listError ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No pudimos cargar tus invitados</EmptyTitle>
            <EmptyDescription>Vuelve a intentarlo para consultar la lista actual.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              variant="outline"
              onClick={() => {
                setNotice(null);
                void loadPortal();
              }}
            >
              <RefreshCw data-icon="inline-start" />
              Reintentar carga
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <>
          {guests.length > 0 && <GuestSummary summary={summary} />}
          <section className="flex flex-col gap-4" aria-labelledby="guest-list-title">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="guest-list-title" className={`${HEADING} text-2xl`}>
                Lista de invitados
              </h2>
              {guests.length > 0 && (
                <div className="flex w-full gap-2 sm:w-auto">
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      setNotice(null);
                      setPasting(true);
                    }}
                    className="min-h-11 flex-1"
                  >
                    <ListPlus data-icon="inline-start" />
                    Añadir varios
                  </Button>
                  <Button
                    ref={addRef}
                    disabled={busy}
                    onClick={(event) => openEditor(null, event.currentTarget)}
                    className="min-h-11 flex-1"
                  >
                    <Plus data-icon="inline-start" />
                    Añadir invitado
                  </Button>
                </div>
              )}
            </div>
            {guests.length > 0 && (
              <>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="guest-search" className="sr-only">
                      Buscar invitados
                    </FieldLabel>
                    <div className="relative">
                      <Search
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                      />
                      <Input
                        id="guest-search"
                        className="min-h-11 pl-9"
                        type="search"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Buscar por nombre o teléfono"
                      />
                    </div>
                  </Field>
                  <Field>
                    <FieldLabel id="guest-filter-label" className="sr-only">
                      Filtrar por respuesta
                    </FieldLabel>
                    <ToggleGroup
                      aria-labelledby="guest-filter-label"
                      variant="outline"
                      value={[statusFilter]}
                      onValueChange={(values) => {
                        if (values.length) setStatusFilter(values[0] as ListFilter);
                      }}
                      className="-mx-4 w-[calc(100%+2rem)]! max-w-none justify-start overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:w-full sm:flex-wrap sm:px-0"
                    >
                      <ToggleGroupItem value="all" className="min-h-11 shrink-0">
                        Todos ({summary.total})
                      </ToggleGroupItem>
                      <ToggleGroupItem value="unsent" className="min-h-11 shrink-0">
                        Sin enviar ({unsent.length})
                      </ToggleGroupItem>
                      {(["pending", "confirmed", "declined"] as const).map((status) => (
                        <ToggleGroupItem key={status} value={status} className="min-h-11 shrink-0">
                          {status === "declined"
                            ? "No asistirán"
                            : status === "confirmed"
                              ? "Confirmados"
                              : "Pendientes"}{" "}
                          ({summary[status]})
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </Field>
                </FieldGroup>
                <div className="flex flex-wrap items-center justify-between gap-x-4">
                  <p role="status" className="text-sm text-muted-foreground">
                    Mostrando {filtered.length} de {guests.length}
                  </p>
                  <div className="-mr-2.5 flex">
                    <Button variant="ghost" className="min-h-11" disabled={busy || refreshing} onClick={() => void refreshGuests(false)}>
                      <RefreshCw data-icon="inline-start" className={refreshing ? "motion-safe:animate-spin" : undefined} />
                      Actualizar lista
                    </Button>
                    <Button variant="ghost" className="min-h-11" onClick={downloadList}>
                      <Download data-icon="inline-start" />
                      Descargar
                    </Button>
                  </div>
                </div>
              </>
            )}
            {!currentLinkConfig && guests.length > 0 && (
              <Alert>
                <AlertDescription>
                  No pudimos preparar los enlaces personalizados. Actualiza la lista para volver a
                  intentarlo.
                </AlertDescription>
              </Alert>
            )}
            {guests.length === 0 ? (
              <Empty className="border bg-card">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Users />
                  </EmptyMedia>
                  <EmptyTitle>Aún no hay invitados</EmptyTitle>
                  <EmptyDescription>
                    Pega tu lista completa o añádelos uno por uno. Cada invitado tendrá su propio
                    enlace.
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button className="min-h-11" onClick={() => setPasting(true)}>
                    <ListPlus data-icon="inline-start" />
                    Añadir varios
                  </Button>
                  <Button
                    ref={addRef}
                    variant="outline"
                    className="min-h-11"
                    onClick={(event) => openEditor(null, event.currentTarget)}
                  >
                    <Plus data-icon="inline-start" />
                    Añadir invitado
                  </Button>
                </EmptyContent>
              </Empty>
            ) : filtered.length === 0 ? (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyTitle>No hay coincidencias</EmptyTitle>
                  <EmptyDescription>
                    {statusFilter === "unsent" && !query
                      ? "Ya compartiste todas las invitaciones desde este dispositivo."
                      : "Prueba otro nombre o cambia el filtro de respuesta."}
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setQuery("");
                      setStatusFilter("all");
                    }}
                  >
                    Limpiar filtros
                  </Button>
                </EmptyContent>
              </Empty>
            ) : (
              <div className="overflow-hidden rounded-2xl border bg-card">
                {filtered.map((guest) => (
                  <GuestRow
                    key={guest.id}
                    guest={guest}
                    link={invitationUrl(currentLinkConfig, account.slug, guest.token)}
                    eventName={eventName}
                    shared={shared[guest.id]}
                    busy={busy}
                    onShared={(id) => markShared(id, true)}
                    onUnshared={(id) => markShared(id, false)}
                    onCopy={(copied, link) => void copyLink(copied, link, `Enlace de ${copied.name} copiado.`)}
                    onShare={(chosen, message) => void shareInvitation(chosen, message)}
                    onEdit={openEditor}
                  />
                ))}
              </div>
            )}
            {guests.length > 0 && (
              <p className="text-sm text-muted-foreground">
                WhatsApp abre el chat con el mensaje preparado y tú lo envías. «Compartida» se guarda
                solo en este dispositivo.
              </p>
            )}
          </section>
        </>
      )}
      {editor && (
        <GuestEditor
          guest={editor.guest}
          onClose={closeEditor}
          onSave={saveGuest}
          onDelete={(guest) => {
            setDeleteError(null);
            setDeleting(guest);
          }}
        />
      )}
      {pasting && <GuestPaste guests={guests} onClose={() => setPasting(false)} onSave={saveMany} />}
      {deleting && (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open && !operation.current) setDeleting(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="[overflow-wrap:anywhere]">¿Eliminar a {deleting.name}?</AlertDialogTitle>
              <AlertDialogDescription>
                Se eliminarán sus datos y su enlace personalizado dejará de funcionar. Esta acción
                no se puede deshacer.
              </AlertDialogDescription>
            </AlertDialogHeader>
            {deleteError && (
              <Alert variant="destructive">
                <AlertDescription>{deleteError}</AlertDescription>
              </Alert>
            )}
            <AlertDialogFooter>
              <Button variant="outline" onClick={() => setDeleting(null)} disabled={busy}>
                Cancelar eliminación
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  void deleteGuest();
                }}
                disabled={busy}
              >
                {busy ? "Eliminando…" : "Sí, eliminar invitado"}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </main>
  );
}
