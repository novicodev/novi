"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Check,
  Clock3,
  Copy,
  LogOut,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Users,
  X,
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
  invitationMessage,
  invitationUrl,
  whatsappUrl,
  STATUS_LABELS,
  TREATMENT_LABELS,
  type OrganizerGuest,
  type StatusFilter,
} from "@/lib/organizer/guests";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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

const GUEST_COLUMNS = "id, name, phone, cupos, treatment, status, token";
type OrganizerAccount = { slug: string; status: "active" | "revoked" };
type Notice = { kind: "success" | "error"; text: string };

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
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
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

  async function copyLink(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setNotice({ kind: "success", text: "Enlace de invitación copiado." });
    } catch {
      setNotice({
        kind: "error",
        text: "No pudimos copiar el enlace. Comprueba el permiso del portapapeles e inténtalo de nuevo.",
      });
    }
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
        className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8"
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
      <main className="mx-auto flex min-h-dvh w-full max-w-md items-center p-6">
        <Card className="w-full">
          <CardHeader>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Novi
            </p>
            <CardTitle>
              <h1>Gestiona tus invitados</h1>
            </CardTitle>
            <CardDescription>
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
      <main className="mx-auto flex w-full max-w-md flex-col gap-5 p-8">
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
  const filtered = filterGuests(guests, query, statusFilter);
  const eventName = currentLinkConfig?.slug === account.slug ? currentLinkConfig.eventName : null;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-8 sm:py-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Novi · invitados
          </p>
          <h1 className="mt-2 [overflow-wrap:anywhere] text-2xl font-semibold tracking-tight sm:text-3xl">
            {eventName || "Tus invitados"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Invita, organiza los cupos y consulta las respuestas en un solo lugar.
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          onClick={signOut}
          disabled={busy}
          className="min-h-11"
        >
          <LogOut data-icon="inline-start" />
          Salir
        </Button>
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
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Resumen de invitados">
            {[
              ["Invitados", summary.total],
              ["Cupos asignados", summary.seats],
              ["Confirmados", summary.confirmed],
              ["Pendientes", summary.pending],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border bg-card p-4">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="mt-2 text-3xl font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <section className="flex flex-col gap-5" aria-labelledby="guest-list-title">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="guest-list-title" className="text-lg font-semibold">
                Lista de invitados
              </h2>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setNotice(null);
                    void loadPortal();
                  }}
                  disabled={busy}
                  className="min-h-11"
                  aria-label="Actualizar lista"
                >
                  <RefreshCw data-icon="inline-start" />
                  <span className="hidden sm:inline">Actualizar</span>
                </Button>
                <Button
                  ref={addRef}
                  disabled={busy}
                  onClick={(event) => openEditor(null, event.currentTarget)}
                  className="min-h-11"
                >
                  <Plus data-icon="inline-start" />
                  Añadir invitado
                </Button>
              </div>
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
                        if (values.length) setStatusFilter(values[0] as StatusFilter);
                      }}
                      className="w-full flex-wrap justify-start"
                    >
                      <ToggleGroupItem value="all" className="min-h-11">
                        Todos ({summary.total})
                      </ToggleGroupItem>
                      {(["pending", "confirmed", "declined"] as const).map((status) => (
                        <ToggleGroupItem key={status} value={status} className="min-h-11">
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
                <p role="status" className="text-sm text-muted-foreground">
                  Mostrando {filtered.length} de {guests.length} invitados
                </p>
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
              <Empty className="border">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Users />
                  </EmptyMedia>
                  <EmptyTitle>Aún no hay invitados</EmptyTitle>
                  <EmptyDescription>
                    Añade al primero y reserva sus cupos para empezar.
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button
                    variant="outline"
                    onClick={(event) => openEditor(null, event.currentTarget)}
                  >
                    Añadir primer invitado
                  </Button>
                </EmptyContent>
              </Empty>
            ) : filtered.length === 0 ? (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyTitle>No hay coincidencias</EmptyTitle>
                  <EmptyDescription>
                    Prueba otro nombre o cambia el filtro de respuesta.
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
              <div className="overflow-hidden rounded-xl border bg-card">
                {filtered.map((guest) => {
                  const link = invitationUrl(currentLinkConfig, account.slug, guest.token);
                  const chat = whatsappUrl(guest.phone);
                  const send = link
                    ? whatsappUrl(guest.phone, invitationMessage(guest.name, eventName, link))
                    : null;
                  const StatusIcon =
                    guest.status === "confirmed" ? Check : guest.status === "declined" ? X : Clock3;
                  return (
                    <article
                      key={guest.id}
                      aria-label={`Invitado: ${guest.name}`}
                      className="flex flex-col gap-4 border-b p-4 last:border-b-0 sm:p-5 lg:flex-row lg:items-center lg:justify-between"
                    >
                      <div className="flex min-w-0 flex-1 flex-col gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="min-w-0 max-w-full text-base font-semibold [overflow-wrap:anywhere]">
                            {guest.name}
                          </h3>
                          <Badge
                            variant={
                              guest.status === "confirmed"
                                ? "success"
                                : guest.status === "pending"
                                  ? "warning"
                                  : "destructive"
                            }
                          >
                            <StatusIcon data-icon="inline-start" aria-hidden="true" />
                            {STATUS_LABELS[guest.status]}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                          <span>
                            {guest.cupos} {guest.cupos === 1 ? "cupo" : "cupos"}
                          </span>
                          <span>
                            {guest.treatment
                              ? (TREATMENT_LABELS[guest.treatment] ?? "Automático")
                              : "Tratamiento automático"}
                          </span>
                        </div>
                        <div className="flex min-w-0 flex-col gap-1 text-sm">
                          <span className="break-all">
                            {guest.phone || (
                              <span className="text-muted-foreground">Sin teléfono</span>
                            )}
                          </span>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col gap-2 lg:max-w-md">
                        <div className="flex flex-wrap gap-2">
                          {send ? (
                            <Button
                              render={<a href={send} target="_blank" rel="noopener noreferrer" />}
                              className="min-h-11"
                            >
                              <Send data-icon="inline-start" />
                              Enviar invitación
                            </Button>
                          ) : (
                            <Button
                              disabled
                              className="min-h-11"
                              title={
                                !chat
                                  ? "Añade o revisa el indicativo del teléfono para compartir por WhatsApp."
                                  : "Actualiza la lista para recuperar el enlace personalizado."
                              }
                            >
                              <Send data-icon="inline-start" />
                              Enviar invitación
                            </Button>
                          )}
                          {chat ? (
                            <Button
                              variant="outline"
                              render={<a href={chat} target="_blank" rel="noopener noreferrer" />}
                              className="min-h-11"
                            >
                              <MessageCircle data-icon="inline-start" />
                              Abrir WhatsApp
                            </Button>
                          ) : (
                            <Button disabled variant="outline" className="min-h-11">
                              <MessageCircle data-icon="inline-start" />
                              Abrir WhatsApp
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            onClick={() => {
                              if (link) void copyLink(link);
                            }}
                            disabled={!link}
                            className="min-h-11"
                          >
                            <Copy data-icon="inline-start" />
                            Copiar enlace
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={(event) => openEditor(guest, event.currentTarget)}
                            disabled={busy}
                            className="min-h-11"
                          >
                            <Pencil data-icon="inline-start" />
                            Editar
                          </Button>
                        </div>
                        {!chat && (
                          <p className="text-xs text-muted-foreground">
                            {guest.phone
                              ? "Revisa el indicativo del teléfono para usar WhatsApp."
                              : "Añade un teléfono para compartir por WhatsApp."}
                          </p>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              WhatsApp abre el chat con el mensaje preparado. Tú confirmas el envío allí.
            </p>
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
