"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { convertServiceRequest } from "@/lib/actions/project-onboarding-admin";
import { qualifyServiceRequest } from "@/lib/actions/service-request-admin";
import { COMMERCIAL_ADDONS, formatAddonPrice, type CommercialAddonId } from "@/lib/commercial/addons";
import {
  addonNames, defaultVariant, deliverableAddons, noviCanBuild, orderAmounts, orderDestination, orderProblems, orderScope, undeliverableAddons,
  type OrderDraft, type OrderProblem, type StartPayment,
} from "@/lib/commercial/orderDraft";
import { invitationSelectionPrice } from "@/lib/commercial/pricing";
import type { RequestQuote } from "@/lib/commercial/quote";
import { availablePortfolioDemos, designLabel, getPortfolioFamily } from "@/lib/portfolio/catalog";
import { suggestEventSlug } from "@/lib/slug";
import type { ConfirmedOrder } from "./OrderConfirmed";

const FORM_ID = "order-form";
const sectionClass = "space-y-3 p-5";
const headingClass = "text-base font-semibold";
const inputClass = "h-11 px-3 text-base md:text-base";
const linkClass = "min-h-11 text-sm underline underline-offset-4";
const digitsOnly = (value: string) => value.replace(/\D/g, "").slice(0, 13);
const grouped = (digits: string) => (digits ? new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 }).format(Number(digits)) : "");

/** Where each unresolved point is corrected. */
const FIELD_IDS: Partial<Record<OrderProblem["field"], string>> = {
  name: "confirmed-event-name", slug: "event-slug", design: "confirmed-design", variant: "confirmed-variant",
  addons: "undeliverable-addons", payment: "start-amount", agreed: "agreed-price", reason: "adjustment-reason",
};

type Props = {
  requestId: string; client: string; quote: RequestQuote | null; requestedAddons: string[]; catalogDesignId: string | null;
  qualified: boolean; expectedUpdatedAt: string; intakeRevision?: number;
  onConfirmed: (order: ConfirmedOrder) => void;
  /** The request's own data and notes, which have their own forms. */
  children?: ReactNode;
};

export function OrderForm({ requestId, client, quote, requestedAddons, catalogDesignId, qualified, expectedUpdatedAt, intakeRevision, onConfirmed, children }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const submitting = useRef(false);
  const requested = COMMERCIAL_ADDONS.map(({ id }) => id).filter((id) => (quote?.addons.map((addon) => addon.id) ?? requestedAddons).includes(id));
  const quotedPriceChanged = quote !== null && quote.total !== invitationSelectionPrice(quote.design.id, requested).total;
  const initialDesign = quote?.design.id ?? catalogDesignId ?? "";

  const [eventName, setEventName] = useState("");
  const [customSlug, setCustomSlug] = useState<string | null>(null);
  const [design, setDesign] = useState(initialDesign);
  const [variant, setVariant] = useState<string>(quote?.variant.id ?? defaultVariant(initialDesign));
  const [byHand, setByHand] = useState(false);
  const [changingDesign, setChangingDesign] = useState(false);
  const [addons, setAddons] = useState<CommercialAddonId[]>(requested);
  const [payment, setPayment] = useState<StartPayment>("full");
  const [otherPayment, setOtherPayment] = useState("");
  const [adjusting, setAdjusting] = useState(quotedPriceChanged);
  const [agreed, setAgreed] = useState(quotedPriceChanged ? String(quote.total) : "");
  const [reason, setReason] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [failure, setFailure] = useState<{ error: string; stale: boolean } | null>(null);
  /** Revision left by qualifying the request here, until the page brings the new one. */
  const [qualifiedAt, setQualifiedAt] = useState<string | null>(null);

  const eventSlug = customSlug ?? (eventName.trim() ? suggestEventSlug(eventName) : "");
  const draft: OrderDraft = { eventName, eventSlug, design, variant, byHand, addons, payment, otherPayment, adjusting, agreed, reason };
  const family = getPortfolioFamily(design);
  const designName = family?.name ?? quote?.design.name ?? design;
  const destination = orderDestination(draft);
  const possible = deliverableAddons(draft);
  const conflicts = undeliverableAddons(draft);
  const unavailable = COMMERCIAL_ADDONS.map(({ id }) => id).filter((id) => !possible.includes(id) && !addons.includes(id));
  const price = invitationSelectionPrice(design || null, addons);
  const { calculated, total, start } = orderAmounts(draft);
  const problems = orderProblems(draft);
  const problem = (field: OrderProblem["field"]) => (reviewed ? problems.find((item) => item.field === field)?.message : undefined);
  const overpaid = payment === "custom" && otherPayment !== "" && total !== null && Number(otherPayment) > total;
  const paymentError = overpaid ? problems.find((item) => item.field === "payment")?.message : problem("payment");
  const designPending = !design || (!variant && destination === "novi");
  const showDesignFields = changingDesign || designPending;
  const money = (value: number | null) => (value === null ? "Por definir" : formatAddonPrice(value));

  const focusProblem = (field: OrderProblem["field"]) => {
    const id = FIELD_IDS[field];
    // The field may only appear with this review (for example, the variant).
    if (id) requestAnimationFrame(() => {
      const element = document.getElementById(id);
      element?.focus({ preventScroll: true });
      element?.scrollIntoView({ block: "center" });
    });
  };

  const submit = () => {
    if (submitting.current) return;
    setReviewed(true);
    setFailure(null);
    if (problems.length) { focusProblem(problems[0].field); return; }
    submitting.current = true;
    startTransition(async () => {
      try {
        let revision = qualified ? expectedUpdatedAt : qualifiedAt;
        if (!revision) {
          const accepted = await qualifyServiceRequest(requestId, expectedUpdatedAt);
          if (!accepted.success) {
            setFailure(accepted.code === "NOT_FOUND"
              ? { error: "El pedido no se creó: la solicitud cambió desde que la abriste. Recarga y revisa antes de confirmar", stale: true }
              : { error: "El pedido no se creó: no pudimos actualizar la solicitud", stale: false });
            return;
          }
          revision = accepted.data.updatedAt;
          setQualifiedAt(revision);
        }
        const result = await convertServiceRequest({ ...orderScope(draft), eventSlug, requestId, expectedUpdatedAt: revision,
          ...(intakeRevision !== undefined ? { intakeRevision } : {}) });
        if (!result.success) {
          setFailure({ error: result.error, stale: result.code === "REVISION_CONFLICT" });
          // A lost answer does not prove that nothing was saved: the page shows the order if it exists.
          if (result.code === "DB_ERROR") router.refresh();
          return;
        }
        onConfirmed({ projectId: result.data.projectId, eventName: eventName.trim(), slug: result.data.slug ?? eventSlug, requestedSlug: eventSlug.trim(), total: total!, start: start! });
        router.refresh();
      } catch {
        setFailure({ error: "No pudimos confirmar el pedido. Recarga y revisa su estado", stale: false });
        router.refresh();
      } finally { submitting.current = false; }
    });
  };

  const paymentOptions: { value: StartPayment; label: string; detail: string }[] = [
    { value: "full", label: "Todo", detail: money(total) },
    { value: "half", label: "La mitad", detail: money(total === null ? null : Math.ceil(total / 2)) },
    { value: "custom", label: "Otro valor", detail: "Tú lo escribes" },
    { value: "none", label: "Sin pago", detail: formatAddonPrice(0) },
  ];

  return <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
    <div className="min-w-0 space-y-5">
      <form id={FORM_ID} aria-label="Pedido" noValidate className="max-lg:[&_:is(input,select,button)]:scroll-mb-44" onSubmit={(event) => { event.preventDefault(); submit(); }}>
        <fieldset disabled={pending} className="min-w-0 divide-y rounded-xl border bg-card">
          <section className={sectionClass}>
            <h2 className={headingClass}>Evento</h2>
            <Field data-invalid={!!problem("name")}>
              <FieldLabel htmlFor="confirmed-event-name">Nombre del evento</FieldLabel>
              <Input id="confirmed-event-name" className={inputClass} maxLength={100} autoComplete="off" placeholder="Por ejemplo, XV de Valentina" value={eventName}
                onChange={(event) => setEventName(event.target.value)} aria-invalid={!!problem("name")} aria-describedby={problem("name") ? "confirmed-event-name-error" : undefined} />
              {problem("name") && <FieldError id="confirmed-event-name-error">{problem("name")}</FieldError>}
            </Field>
            {customSlug !== null ? <Field data-invalid={!!problem("slug")}>
              <FieldLabel htmlFor="event-slug">Dirección de la invitación</FieldLabel>
              <Input id="event-slug" className={inputClass} maxLength={60} autoCapitalize="none" autoCorrect="off" spellCheck={false} value={customSlug}
                onChange={(event) => setCustomSlug(event.target.value)} aria-invalid={!!problem("slug")} aria-describedby={`event-slug-help${problem("slug") ? " event-slug-error" : ""}`} />
              <FieldDescription id="event-slug-help">Quedará fija al confirmar. Si ya existe, le añadimos un número.</FieldDescription>
              {problem("slug") && <FieldError id="event-slug-error">{problem("slug")}</FieldError>}
              <button type="button" className={`${linkClass} self-start`} onClick={() => setCustomSlug(null)}>Usar nombre del evento</button>
            </Field> : eventSlug && <p className="flex flex-wrap items-center gap-x-4 text-sm text-muted-foreground">
              <span>Quedará en <span className="break-all font-medium text-foreground">invitanovi.com/{eventSlug}</span></span>
              <button type="button" className={linkClass} onClick={() => setCustomSlug(eventSlug)}>Cambiar dirección</button>
            </p>}
          </section>

          <section className={sectionClass}>
            <h2 className={headingClass}>Diseño</h2>
            {design && <div className="flex items-center gap-4">
              {family && <Image src={(family.variants.find((item) => item.slug === variant) ?? family).thumbnail} alt="" width={56} height={70} unoptimized className="h-[70px] w-14 shrink-0 rounded-lg object-cover" />}
              <div className="min-w-0 flex-1">
                <p className="font-medium">{family ? designLabel(family) : designName}</p>
                <p className="text-sm text-muted-foreground">{family?.variants.find((item) => item.slug === variant)?.name ?? "Sin versión acordada"} · {destination === "novi" ? "Se arma en Novi" : "Se arma a mano"}</p>
              </div>
              {!designPending && <button type="button" className={linkClass} aria-expanded={changingDesign} onClick={() => setChangingDesign(!changingDesign)}>{changingDesign ? "Listo" : "Cambiar"}</button>}
            </div>}
            {showDesignFields && <div className="grid gap-3 sm:grid-cols-2">
              <Field data-invalid={!!problem("design")}>
                <FieldLabel htmlFor="confirmed-design">Diseño del pedido</FieldLabel>
                <NativeSelect id="confirmed-design" className="w-full [&>select]:min-h-11" value={design} aria-invalid={!!problem("design")}
                  onChange={(event) => { setDesign(event.target.value); setVariant(defaultVariant(event.target.value)); setByHand(false); setChangingDesign(true); }}>
                  <option value="">Elige un diseño</option>
                  {initialDesign && !availablePortfolioDemos.some((item) => item.slug === initialDesign) && <option value={initialDesign}>{quote?.design.name ?? getPortfolioFamily(initialDesign)?.name ?? initialDesign}</option>}
                  {availablePortfolioDemos.map((item) => <option key={item.slug} value={item.slug}>{designLabel(item)}</option>)}
                </NativeSelect>
                {problem("design") && <FieldError>{problem("design")}</FieldError>}
              </Field>
              {family && (family.variants.length > 1 || !variant) && <Field data-invalid={!!problem("variant")}>
                <FieldLabel htmlFor="confirmed-variant">Versión</FieldLabel>
                <NativeSelect id="confirmed-variant" className="w-full [&>select]:min-h-11" value={variant} aria-invalid={!!problem("variant")} onChange={(event) => { setVariant(event.target.value); setChangingDesign(true); }}>
                  <option value="">Sin versión acordada</option>
                  {family.variants.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
                </NativeSelect>
                {problem("variant") && <FieldError>{problem("variant")}</FieldError>}
              </Field>}
              {design && <Field>
                <FieldLabel htmlFor="delivery-destination">Dónde se arma</FieldLabel>
                <NativeSelect id="delivery-destination" className="w-full [&>select]:min-h-11" value={destination ?? ""} onChange={(event) => { setByHand(event.target.value === "astro"); setChangingDesign(true); }}>
                  {noviCanBuild(design, variant) && <option value="novi">En Novi</option>}
                  <option value="astro">A mano</option>
                </NativeSelect>
                {!noviCanBuild(design, variant) && <FieldDescription>Esta selección todavía no se puede armar en Novi.</FieldDescription>}
              </Field>}
            </div>}
          </section>

          <section className={sectionClass}>
            <h2 className={headingClass}>Extras</h2>
            {conflicts.length > 0 && <div id="undeliverable-addons" tabIndex={-1} className="space-y-3 rounded-lg border border-warning/40 bg-warning/5 p-4 text-sm">
              {conflicts.map((id) => <p key={id} className="font-medium text-warning">{requested.includes(id) ? "Pidió" : "Elegiste"} {addonNames([id])}, pero {designName} todavía no tiene ese extra{destination === "novi" && !family?.unavailableAddons?.includes(id) ? " en Novi" : ""}.</p>)}
              <p>Decide cómo sigue antes de confirmar.</p>
              <div className="flex flex-wrap gap-2">
                {conflicts.map((id) => <Button key={id} type="button" variant="outline" className="min-h-11 px-4" onClick={() => setAddons(addons.filter((item) => item !== id))}>Quitar {addonNames([id])}</Button>)}
                {destination === "novi" && conflicts.some((id) => !family?.unavailableAddons?.includes(id)) && <Button type="button" variant="outline" className="min-h-11 px-4" onClick={() => setByHand(true)}>Armar todo a mano</Button>}
              </div>
            </div>}
            <ul className="divide-y">
              {COMMERCIAL_ADDONS.filter(({ id }) => possible.includes(id)).map((addon) => <li key={addon.id}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3 py-2">
                  <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={addons.includes(addon.id)}
                    onChange={(event) => { const checked = event.target.checked; setAddons(COMMERCIAL_ADDONS.map(({ id }) => id).filter((id) => (id === addon.id ? checked : addons.includes(id)))); }} />
                  <span className="min-w-0 flex-1">{addon.name}{requested.includes(addon.id) && <span className="ml-2 whitespace-nowrap rounded-full bg-success/10 px-2 py-0.5 text-xs font-medium text-success">Lo pidió</span>}
                    {addon.id === "novi-rsvp" && addons.includes(addon.id) && <span className="block text-sm text-muted-foreground">Reemplaza la confirmación por WhatsApp</span>}</span>
                  <span className="tabular-nums">{formatAddonPrice(addon.price)}</span>
                </label>
              </li>)}
            </ul>
            {unavailable.length > 0 && <p className="text-sm text-muted-foreground">{unavailable.length > 1 ? "No disponibles" : "No disponible"} con {designName}{destination === "novi" && unavailable.some((id) => !family?.unavailableAddons?.includes(id)) ? " en Novi" : ""}: {addonNames(unavailable)}.</p>}
          </section>

          <section className={sectionClass}>
            <fieldset className="min-w-0 space-y-3">
              <legend className={headingClass}>Pago para empezar</legend>
              <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
                {paymentOptions.map((option) => <label key={option.value} className="relative flex min-h-16 cursor-pointer flex-col justify-center rounded-lg border px-3 py-2 has-[:checked]:border-primary has-[:checked]:bg-muted has-[:checked]:ring-1 has-[:checked]:ring-primary has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50">
                  <input type="radio" name="paymentMode" value={option.value} className="absolute inset-0 cursor-pointer opacity-0" checked={payment === option.value} onChange={() => setPayment(option.value)} />
                  <span className="font-medium">{option.label}</span><span className="text-sm text-muted-foreground tabular-nums">{option.detail}</span>
                </label>)}
              </div>
            </fieldset>
            {payment === "custom" && <Field data-invalid={!!paymentError}>
              <FieldLabel htmlFor="start-amount">Valor para empezar</FieldLabel>
              <Input id="start-amount" className={inputClass} inputMode="numeric" autoComplete="off" value={grouped(otherPayment)} onChange={(event) => setOtherPayment(digitsOnly(event.target.value))}
                aria-invalid={!!paymentError} aria-describedby={paymentError ? "start-amount-error" : undefined} />
              {paymentError && <FieldError id="start-amount-error">{paymentError}</FieldError>}
            </Field>}
            <p className="text-sm text-muted-foreground">{start === 0 ? `Podrás enviarle el formulario a ${client} sin esperar un pago.` : "El formulario se habilita cuando registres este pago."}</p>
          </section>
        </fieldset>
      </form>
      {children}
    </div>

    {/* On a phone the button stays at the bottom of the screen while the order is reviewed. */}
    <aside aria-label="Resumen del pedido" className="contents lg:sticky lg:top-20 lg:block lg:rounded-xl lg:border lg:bg-card">
      <div className="space-y-2 rounded-xl border bg-card p-5 lg:rounded-none lg:border-0 lg:bg-transparent">
        <p className="flex justify-between gap-3"><span>Invitación{designName ? ` ${designName}` : ""}</span><span className="tabular-nums">{formatAddonPrice(price.base)}</span></p>
        {COMMERCIAL_ADDONS.filter(({ id }) => addons.includes(id)).map((addon) => <p key={addon.id} className="flex justify-between gap-3"><span>{addon.name}</span><span className="tabular-nums">{formatAddonPrice(addon.price)}</span></p>)}
        <p className="flex justify-between gap-3 border-t pt-3 font-semibold"><span>Total</span><span className="tabular-nums">{adjusting && total !== calculated && <s className="mr-2 font-normal text-muted-foreground">{formatAddonPrice(calculated)}</s>}{money(total)}</span></p>
        {quotedPriceChanged && <p className="text-sm text-muted-foreground">Cuando pidió, el total era {formatAddonPrice(quote.total)}. Si respetas ese precio, escribe el motivo.</p>}
        {adjusting ? <div className="space-y-3 rounded-lg border p-4">
          <Field data-invalid={!!problem("agreed")}>
            <FieldLabel htmlFor="agreed-price">Precio acordado</FieldLabel>
            <Input id="agreed-price" form={FORM_ID} className={inputClass} inputMode="numeric" autoComplete="off" disabled={pending} value={grouped(agreed)} onChange={(event) => setAgreed(digitsOnly(event.target.value))} aria-invalid={!!problem("agreed")} />
            {problem("agreed") && <FieldError>{problem("agreed")}</FieldError>}
          </Field>
          <Field data-invalid={!!problem("reason")}>
            <FieldLabel htmlFor="adjustment-reason">Motivo del ajuste</FieldLabel>
            <Input id="adjustment-reason" form={FORM_ID} className={inputClass} maxLength={500} autoComplete="off" disabled={pending} placeholder="Por ejemplo, descuento" value={reason} onChange={(event) => setReason(event.target.value)} aria-invalid={!!problem("reason")} />
            {problem("reason") && <FieldError>{problem("reason")}</FieldError>}
          </Field>
          <button type="button" className={linkClass} disabled={pending} onClick={() => { setAdjusting(false); setAgreed(""); setReason(""); }}>Usar el precio de hoy, {formatAddonPrice(calculated)}</button>
        </div> : <button type="button" className={linkClass} disabled={pending} onClick={() => { setAdjusting(true); setAgreed(String(calculated)); }}>Ajustar precio</button>}
        <div className="hidden rounded-lg bg-muted p-3.5 lg:block">
          <p className="flex items-baseline justify-between gap-3 text-lg font-semibold"><span>Para empezar</span><span className="text-2xl tabular-nums">{money(start)}</span></p>
          {start !== null && total !== null && start < total && <p className="flex justify-between gap-3 text-sm text-muted-foreground"><span>Queda por cobrar</span><span className="tabular-nums">{formatAddonPrice(total - start)}</span></p>}
        </div>
      </div>
      <div className="sticky bottom-0 z-10 -mx-4 space-y-2.5 border-t bg-card px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:px-5 lg:pt-0 lg:pb-5">
        {failure && <div role="alert" className="space-y-1 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
          <p className="font-medium text-destructive">{failure.error.replace(/\.?$/, ".")}</p>
          {!failure.stale && <p>Lo que llenaste sigue aquí.</p>}
        </div>}
        {reviewed && problems.length > 0 && <p role="status" className="text-sm font-medium text-destructive">{problems.map((item) => item.message).join(" ")}</p>}
        <p className="flex items-baseline justify-between gap-3 lg:hidden"><span>Para empezar{start !== null && total !== null && start < total && <span className="block text-sm text-muted-foreground">Quedan {formatAddonPrice(total - start)} por cobrar</span>}</span><strong className="text-lg tabular-nums">{money(start)}</strong></p>
        <Button type="submit" form={FORM_ID} disabled={pending} className="min-h-12 w-full text-base">{pending ? "Confirmando…" : failure && !failure.stale ? "Intentar de nuevo" : "Confirmar pedido"}</Button>
        <p className="hidden text-sm text-muted-foreground lg:block">Se crea el pedido. A {client} no le llega ningún mensaje.</p>
      </div>
    </aside>
  </div>;
}
