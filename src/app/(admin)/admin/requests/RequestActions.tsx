"use client";

import { useState, useTransition, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addInternalNote, updateServiceRequestStatus } from "@/lib/actions/service-request-admin";
import { convertServiceRequest } from "@/lib/actions/project-onboarding-admin";

type Package = {
  id: string;
  name: string;
  price?: number | null;
  capabilities?: unknown;
  description?: string | null;
};

type Mapping = {
  packageId: string;
  templateId: string;
  templateName: string;
};

type Props = {
  id: string;
  status: string;
  projectId?: string | null;
  contactName?: string;
  packages?: Package[];
  mappings?: Mapping[];
  contactChannel?: string | null;
  contactValue?: string | null;
  eventType?: string | null;
  eventDate?: string | null;
};

function formatPriceCOP(value: number | null | undefined): string | null {
  if (value == null || Number.isNaN(Number(value))) return null;
  try {
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 0,
    }).format(Number(value));
  } catch {
    return `$${Number(value).toLocaleString("es-CO")}`;
  }
}

function capabilitiesLabel(capabilities: unknown): string | null {
  if (!Array.isArray(capabilities) || capabilities.length === 0) return null;
  const items = capabilities.filter((c) => typeof c === "string" && c.length > 0) as string[];
  if (items.length === 0) return null;
  return items.join(" · ");
}

const STATUS_LABELS: Record<string, string> = { new: "Nueva", contacted: "Contactada", qualified: "Calificada", converted: "Convertida", "in-production": "En producción", delivered: "Entregada", rejected: "Descartada" };

export function RequestActions({
  id,
  status,
  projectId,
  contactName = "Evento",
  packages = [],
  mappings = [],
  contactChannel,
  contactValue,
  eventType,
  eventDate,
}: Props) {
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const [selectedPackage, setSelectedPackage] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [eventName, setEventName] = useState(contactName);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  let router: ReturnType<typeof useRouter>;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    router = useRouter();
  } catch {
    router = { refresh: () => {} } as unknown as ReturnType<typeof useRouter>;
  }
  const [createdProjectId, setCreatedProjectId] = useState<string | null>(null);
  const effectiveProjectId = createdProjectId ?? projectId;
  const run = (action: () => Promise<{ success: boolean }>, success: string) =>
    startTransition(async () => setMessage((await action()).success ? success : "No se pudo guardar."));
  const filteredTemplates = useMemo(() => {
    if (!selectedPackage) return mappings;
    return mappings.filter((m) => m.packageId === selectedPackage);
  }, [selectedPackage, mappings]);

  const handleSelectPackage = (pkgId: string) => {
    setSelectedPackage(pkgId);
    setSelectedTemplate("");
  };

  const canContinueStep1 = eventName.trim().length >= 2;
  const canContinueStep2 = selectedPackage.length > 0;
  const hasTemplates = filteredTemplates.length > 0;
  const canCreate = selectedPackage && selectedTemplate && hasTemplates && canContinueStep1 && !pending;

  const handleConvert = () => {
    if (!canCreate) return;
    startTransition(async () => {
      const result = await convertServiceRequest({
        requestId: id,
        packageId: selectedPackage,
        templateId: selectedTemplate,
        eventName: eventName.trim(),
      });
      if (result.success) {
        if (result.data.existing) {
          setCreatedProjectId(result.data.projectId);
          setMessage("Proyecto existente.");
          router.refresh();
        } else {
          setCreatedProjectId(result.data.projectId);
          setMessage(
            result.data.onboardingPath
              ? `Proyecto creado. Enlace privado: ${result.data.onboardingPath}`
              : "Proyecto creado.",
          );
          router.refresh();
        }
      } else {
        setMessage(result.error);
      }
    });
  };

  return (
    <div className="space-y-4 rounded-lg border bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
      <label className="block text-sm font-medium">
        Actualizar estado
        <select
          aria-label="Estado de la solicitud"
          defaultValue={status}
          disabled={pending}
          onChange={(e) => {
            const next = e.target.value;
            if (next === "converted" && !effectiveProjectId) {
              setMessage("Usa 'Crear proyecto' para convertir — no cambies a 'converted' manual.");
              e.target.value = status;
              return;
            }
            run(() => updateServiceRequestStatus(id, next), "Estado actualizado.");
          }}
          className="mt-1 block w-full rounded-md border p-2"
        >
          {["new", "contacted", "qualified", "converted", "in-production", "delivered", "rejected"].map((value) => (
            <option key={value} disabled={value === "converted" && !effectiveProjectId} value={value}>
              {STATUS_LABELS[value] ?? value}
              {value === "converted" && !effectiveProjectId ? " (via Crear proyecto)" : ""}
            </option>
          ))}
        </select>
      </label>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const note = new FormData(e.currentTarget).get("note");
          run(() => addInternalNote(id, note), "Nota guardada.");
          e.currentTarget.reset();
        }}
        className="space-y-2"
      >
        <label className="block text-sm font-medium">
          Nota interna
          <textarea name="note" required rows={3} className="mt-1 block w-full rounded-md border p-2" />
        </label>
        <button disabled={pending} className="rounded-md bg-zinc-900 px-3 py-2 text-sm text-white">
          Guardar nota
        </button>
      </form>

      {effectiveProjectId ? (
        <div className="border-t pt-4">
          <Link className="inline-flex rounded-md border px-3 py-2 text-sm" href={`/admin/projects/${effectiveProjectId}`}>
            Abrir proyecto
          </Link>
        </div>
      ) : status === "qualified" ? (
        <div className="space-y-4 border-t pt-4">
          <h3 className="font-medium">Crear proyecto</h3>

          {/* Step indicator */}
          <div className="flex items-center gap-2 text-xs">
            {[1, 2, 3].map((n) => (
              <div key={n} className="flex items-center gap-2">
                <span
                  className={
                    "flex h-6 w-6 items-center justify-center rounded-full border text-xs font-medium " +
                    (step === n
                      ? "border-zinc-900 bg-zinc-900 text-white"
                      : step > n
                        ? "border-zinc-900 bg-white text-zinc-900"
                        : "border-zinc-200 bg-white text-zinc-500")
                  }
                >
                  {n}
                </span>
                {n < 3 && <span className="h-px w-6 bg-zinc-200" aria-hidden />}
              </div>
            ))}
            <span className="ml-2 text-zinc-500">
              Paso {step} de 3: {step === 1 ? "Cliente" : step === 2 ? "Paquete" : "Estilo"}
            </span>
          </div>

          {/* Paso 1 */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium">
                  Nombre del evento
                  <input
                    value={eventName}
                    onChange={(e) => setEventName(e.target.value)}
                    required
                    minLength={2}
                    className="mt-1 block w-full rounded-md border p-2"
                    placeholder="Ej. Boda Ana & Juan"
                  />
                </label>
                {eventName.trim().length > 0 && eventName.trim().length < 2 && (
                  <p className="mt-1 text-xs text-amber-600">Mínimo 2 caracteres.</p>
                )}
              </div>

              {(contactChannel || contactValue || eventType || contactName) && (
                <div className="rounded-md border bg-zinc-50 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="font-medium">Solicitud</p>
                  <dl className="mt-1 space-y-1 text-zinc-600 dark:text-zinc-400">
                    <div>
                      <dt className="inline font-medium">Contacto: </dt>
                      <dd className="inline">
                        {contactName}
                        {contactChannel && contactValue ? ` · ${contactChannel}: ${contactValue}` : ""}
                      </dd>
                    </div>
                    {eventType && (
                      <div>
                        <dt className="inline font-medium">Tipo: </dt>
                        <dd className="inline">
                          {eventType}
                          {eventDate ? ` · ${eventDate}` : ""}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={!canContinueStep1}
                  onClick={() => setStep(2)}
                  className="rounded-md bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-50"
                >
                  Continuar
                </button>
              </div>
            </div>
          )}

          {/* Paso 2 */}
          {step === 2 && (
            <div className="space-y-4">
              <p className="text-sm font-medium">Elige un paquete</p>
              {packages.length === 0 ? (
                <p className="text-sm text-zinc-500">No hay paquetes disponibles.</p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {packages.map((pkg) => {
                    const selected = selectedPackage === pkg.id;
                    const price = formatPriceCOP(pkg.price);
                    const caps = capabilitiesLabel(pkg.capabilities);
                    const description = caps ?? (typeof pkg.description === "string" ? pkg.description : null);
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => handleSelectPackage(pkg.id)}
                        className={
                          "relative rounded-lg border p-4 text-left transition hover:border-zinc-400 " +
                          (selected
                            ? "border-2 border-zinc-900 bg-zinc-900 text-white"
                            : "border-zinc-200 bg-white")
                        }
                      >
                        {selected && (
                          <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-white text-zinc-900">
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            >
                              <path
                                fillRule="evenodd"
                                d="M16.704 4.153a.75.75 0 01.143 1.052l-7 9.5a.75.75 0 01-1.127.075l-3.5-3.5a.75.75 0 011.06-1.06l2.5 2.5 6.5-8.75a.75.75 0 011.06-.143z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </span>
                        )}
                        <span className={"block text-sm font-medium " + (selected ? "text-white" : "text-zinc-900")}>
                          {pkg.name}
                        </span>
                        {price && (
                          <span
                            className={
                              "mt-1 block text-sm font-semibold " + (selected ? "text-zinc-100" : "text-zinc-700")
                            }
                          >
                            {price}
                          </span>
                        )}
                        {description && (
                          <span
                            className={
                              "mt-1 block text-xs leading-snug " + (selected ? "text-zinc-200" : "text-zinc-500")
                            }
                          >
                            {description}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="rounded-md border px-4 py-2 text-sm"
                >
                  Atrás
                </button>
                <button
                  type="button"
                  disabled={!canContinueStep2}
                  onClick={() => setStep(3)}
                  className="rounded-md bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-50"
                >
                  Continuar
                </button>
              </div>
            </div>
          )}

          {/* Paso 3 */}
          {step === 3 && (
            <div className="space-y-4">
              <p className="text-sm font-medium">Elige un estilo</p>
              {!hasTemplates ? (
                <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300">
                  Este paquete no tiene plantillas asociadas.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {filteredTemplates.map((m) => {
                    const selected = selectedTemplate === m.templateId;
                    return (
                      <button
                        key={`${m.packageId}-${m.templateId}`}
                        type="button"
                        onClick={() => setSelectedTemplate(m.templateId)}
                        className={
                          "relative rounded-lg border p-3 text-left transition hover:border-zinc-400 " +
                          (selected
                            ? "border-2 border-zinc-900 bg-zinc-900 text-white"
                            : "border-zinc-200 bg-white")
                        }
                      >
                        {selected && (
                          <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-white text-zinc-900">
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            >
                              <path
                                fillRule="evenodd"
                                d="M16.704 4.153a.75.75 0 01.143 1.052l-7 9.5a.75.75 0 01-1.127.075l-3.5-3.5a.75.75 0 011.06-1.06l2.5 2.5 6.5-8.75a.75.75 0 011.06-.143z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </span>
                        )}
                        <div
                          className={
                            "flex aspect-[16/9] items-center justify-center rounded-md border text-xs font-medium " +
                            (selected
                              ? "border-zinc-700 bg-zinc-800 text-zinc-100"
                              : "border-zinc-200 bg-zinc-100 text-zinc-600")
                          }
                        >
                          {m.templateName}
                        </div>
                        <span
                          className={
                            "mt-2 block text-sm font-medium " + (selected ? "text-white" : "text-zinc-900")
                          }
                        >
                          {m.templateName}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="rounded-md border px-4 py-2 text-sm"
                >
                  Atrás
                </button>
                <button
                  type="button"
                  disabled={!canCreate}
                  onClick={handleConvert}
                  className="rounded-md bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-50"
                >
                  {pending ? "Creando..." : "Crear proyecto y enlace"}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : status !== "qualified" ? (
        <p className="border-t pt-4 text-sm text-zinc-500">Califica la solicitud para crear el proyecto.</p>
      ) : null}
      {createdProjectId && !projectId ? (
        <Link className="inline-flex rounded-md border px-3 py-2 text-sm" href={`/admin/projects/${createdProjectId}`}>
          Abrir proyecto
        </Link>
      ) : null}
      <p role="status" aria-live="polite" className="text-sm text-zinc-500">
        {message}
      </p>
    </div>
  );
}
