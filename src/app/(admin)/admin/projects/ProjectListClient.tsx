"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { formatRelative } from "@/lib/human-time";
import type { ProjectPaymentSummary } from "@/lib/payments/types";
import type { DerivedOrderStatus } from "@/lib/orders/orderStatus";
import { OrderStatusBadge } from "@/components/orders/OrderStatusBadge";

export type ProjectCard = {
  id: string;
  slug: string;
  status: string;
  updated_at: string;
  customerName: string | null;
  packageName: string | null;
  agreedTotal: number | null;
  templateName: string | null;
  eventStatus: string | null;
  onboardingStatus: string | null;
  onboardingLastUsedAt: string | null;
  lastActivityAt: string | null;
  lastActivityType: string | null;
  paymentSummary: ProjectPaymentSummary | null;
  orderStatus: DerivedOrderStatus | null;
};

const STATUS_LABELS: Record<string, string> = {
  draft: "Borrador",
  ready: "Listo",
  in_progress: "En diseño",
  review: "En revisión",
  approved: "Aprobado",
};

const STATUS_STYLES: Record<string, string> = {
  draft: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  ready: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300",
  in_progress: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  review: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  approved: "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-200",
};

const ONBOARDING_LABEL: Record<string, { label: string; dot: string }> = {
  active: { label: "Onboarding activo", dot: "bg-amber-500" },
  completed: { label: "Onboarding completado", dot: "bg-emerald-500" },
  revoked: { label: "Link revocado", dot: "bg-red-500" },
};

export function formatPriceCOP(value: number): string {
  try {
    return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(value);
  } catch {
    return `$${value}`;
  }
}

export function formatCompactCOP(value: number | null): string {
  if (value === null) return "Total por definir";
  if (value < 1_000) return formatPriceCOP(value);

  const units = [
    { threshold: 1_000_000_000, suffix: "B" },
    { threshold: 1_000_000, suffix: "M" },
    { threshold: 1_000, suffix: "k" },
  ] as const;
  const unit = units.find(({ threshold }) => value >= threshold);
  if (!unit) return formatPriceCOP(value);

  const compact = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 }).format(value / unit.threshold);
  return `$${compact}${unit.suffix}`;
}

const FINANCIAL_STATUS_LABELS: Record<ProjectPaymentSummary["paymentStatus"], string> = {
  unpriced: "Por definir",
  unpaid: "Sin pago",
  partial: "Parcial",
  paid: "Pagado",
  overpaid: "Sobrepago",
};

const FINANCIAL_STATUS_STYLES: Record<ProjectPaymentSummary["paymentStatus"], string> = {
  unpriced: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  unpaid: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  partial: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200",
  paid: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  overpaid: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
};

const STATUS_FILTERS = [
  { key: "all", label: "Todos" },
  { key: "draft", label: "Borrador" },
  { key: "ready", label: "Listo" },
  { key: "in_progress", label: "En diseño" },
  { key: "review", label: "En revisión" },
  { key: "approved", label: "Aprobado" },
] as const;

export function ProjectListClient({
  projects,
  initialStatus,
  initialOnboardingFilter,
  financialSummaryError,
}: {
  projects: ProjectCard[];
  initialStatus?: string;
  initialOnboardingFilter?: string;
  financialSummaryError: string | null;
}) {
  const [query, setQuery] = useState("");
  const [copiedProjectId, setCopiedProjectId] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [status, setStatus] = useState<string>(() => {
    if (initialOnboardingFilter) return "all";
    if (initialStatus && ["draft", "ready", "in_progress", "review", "approved"].includes(initialStatus)) {
      return initialStatus;
    }
    return "all";
  });
  const [onboardingFilter] = useState<string | undefined>(initialOnboardingFilter);
  const [page, setPage] = useState(0);
  const pageSize = 20;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (onboardingFilter && p.onboardingStatus !== onboardingFilter) return false;
      if (status !== "all" && p.status !== status) return false;
      if (!q) return true;
      const hay = [p.slug, p.customerName ?? "", p.packageName ?? "", p.templateName ?? ""].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }, [projects, query, status, onboardingFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const slice = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  async function copyLink(id: string) {
    const url = typeof window !== "undefined" ? `${window.location.origin}/admin/projects/${id}` : "";
    try {
      await navigator.clipboard.writeText(url);
      setCopyError(null);
      setCopiedProjectId(id);
      window.setTimeout(() => setCopiedProjectId((current) => current === id ? null : current), 2200);
    } catch {
      try {
        const el = document.createElement("textarea");
        el.value = url;
        document.body.appendChild(el);
        el.select();
        const copied = document.execCommand("copy");
        document.body.removeChild(el);
        if (!copied) throw new Error("copy failed");
        setCopyError(null);
        setCopiedProjectId(id);
        window.setTimeout(() => setCopiedProjectId((current) => current === id ? null : current), 2200);
      } catch {
        setCopiedProjectId(null);
        setCopyError("No se pudo copiar el enlace. Inténtalo de nuevo.");
      }
    }
  }

  return (
    <div className="space-y-4">
      {/* Search + filters */}
      <div className="flex flex-col gap-3">
        <div className="relative">
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Buscar por cliente, slug, paquete o plantilla…"
            className="w-full rounded-xl border bg-white px-4 py-2.5 text-sm placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 dark:bg-zinc-900 dark:border-zinc-800 dark:placeholder:text-zinc-500"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((f) => (
            <button
              type="button"
              key={f.key}
              onClick={() => {
                setStatus(f.key);
                setPage(0);
              }}
              className={
                status === f.key
                  ? "rounded-full bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white dark:bg-white dark:text-zinc-900"
                  : "rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
              }
              aria-pressed={status === f.key}
            >
              {f.label}
            </button>
          ))}
          <span className="ml-auto text-xs text-zinc-500 self-center">
            {filtered.length} proyecto{filtered.length !== 1 ? "s" : ""}
          </span>
        </div>
      </div>

      {copyError && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{copyError}</p>}
      {financialSummaryError && (
        <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          La señal financiera no está disponible en este momento. Los datos mostrados no incluyen un cálculo financiero.
        </p>
      )}

      {slice.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-white p-10 text-center dark:bg-zinc-950 dark:border-zinc-800">
          <p className="text-sm text-zinc-500">No hay proyectos que coincidan con tu búsqueda.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {slice.map((p) => {
            const phaseStyle = STATUS_STYLES[p.status] ?? "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300";
            const onboarding = p.onboardingStatus ? ONBOARDING_LABEL[p.onboardingStatus] : null;
            return (
              <article key={p.id} className="flex flex-col rounded-xl bg-card p-4 ring-1 ring-foreground/10">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{p.customerName ?? "Cliente sin nombre"}</p>
                    <p className="truncate font-mono text-xs text-muted-foreground">/{p.slug}</p>
                    <OrderStatusBadge status={p.orderStatus} className="mt-1.5" />
                  </div>
                  {onboarding && (
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-zinc-50 px-2 py-1 text-[11px] font-medium text-zinc-600 ring-1 ring-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-800">
                      <span className={`h-1.5 w-1.5 rounded-full ${onboarding.dot}`} />
                      {onboarding.label}
                    </span>
                  )}
                </div>

                <div className="mt-3 space-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                  {p.packageName && (
                    <p>
                      <span className="font-medium text-zinc-700 dark:text-zinc-200">{p.packageName}</span>
                    </p>
                  )}
                  {p.templateName && <p>Plantilla: {p.templateName}</p>}
                </div>

                <div className="mt-3 rounded-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-900/70" aria-label="Señal financiera">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">Finanzas</span>
                    {p.paymentSummary ? (
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${FINANCIAL_STATUS_STYLES[p.paymentSummary.paymentStatus]}`}>
                        {FINANCIAL_STATUS_LABELS[p.paymentSummary.paymentStatus]}
                      </span>
                    ) : (
                      <span className="text-[11px] text-zinc-500">No disponible</span>
                    )}
                  </div>
                  {p.paymentSummary && (
                    <>
                      <p
                        className="mt-1 text-sm font-semibold text-zinc-800 dark:text-zinc-100"
                        title={`Pagado: ${formatPriceCOP(p.paymentSummary.paidAmount)} · Total: ${p.agreedTotal == null ? "Por definir" : formatPriceCOP(p.agreedTotal)}`}
                      >
                        <span aria-hidden="true">
                          {formatCompactCOP(p.paymentSummary.paidAmount)} / {formatCompactCOP(p.agreedTotal)}
                        </span>
                        <span className="sr-only">
                          Pagado {formatPriceCOP(p.paymentSummary.paidAmount)}. Total {p.agreedTotal == null ? "por definir" : formatPriceCOP(p.agreedTotal)}.
                        </span>
                      </p>
                      {p.paymentSummary.paymentStatus === "overpaid" && p.paymentSummary.overpayment > 0 && (
                        <p className="mt-0.5 text-[11px] font-medium text-rose-700 dark:text-rose-300">
                          Sobrepago: {formatCompactCOP(p.paymentSummary.overpayment)}
                        </p>
                      )}
                    </>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${phaseStyle}`}>{STATUS_LABELS[p.status] ?? p.status}</span>
                  {p.eventStatus && (
                    <span
                      className={
                        p.eventStatus === "published"
                          ? "inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300"
                          : "inline-flex rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                      }
                    >
                      {p.eventStatus === "published" ? "Invitación publicada" : "Invitación borrador"}
                    </span>
                  )}
                </div>

                <p className="mt-3 text-xs text-zinc-500">
                  Última actividad: {p.lastActivityAt ? formatRelative(p.lastActivityAt) : formatRelative(p.updated_at)}
                </p>

                <div className="mt-4 flex gap-2">
                  <Link
                    href={`/admin/projects/${p.id}`}
                    className="inline-flex flex-1 items-center justify-center rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                  >
                    Abrir
                  </Link>
                  {p.onboardingStatus === "active" && (
                    <button
                      type="button"
                      onClick={() => copyLink(p.id)}
                      className="inline-flex items-center justify-center rounded-lg border bg-white px-3 py-2 text-xs font-medium hover:bg-zinc-50 dark:bg-zinc-900 dark:border-zinc-800 dark:hover:bg-zinc-800"
                    >
                      {copiedProjectId === p.id ? "¡Enlace interno copiado!" : "Copiar enlace interno"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="rounded-lg border px-3 py-1.5 text-xs disabled:opacity-40 dark:border-zinc-800"
          >
            Anterior
          </button>
          <span className="text-xs text-zinc-500">
            Página {safePage + 1} de {totalPages}
          </span>
          <button
            disabled={safePage >= totalPages - 1}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            className="rounded-lg border px-3 py-1.5 text-xs disabled:opacity-40 dark:border-zinc-800"
          >
            Siguiente
          </button>
        </div>
      )}
    </div>
  );
}
