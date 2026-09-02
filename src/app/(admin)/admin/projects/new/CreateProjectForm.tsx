"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createProjectWithBrief } from "@/lib/actions/create-project";

interface RefOption {
  id: string;
  name: string;
}

interface OrderOption {
  id: string;
  customer_id: string;
  package_id: string;
  status: string;
}

export function CreateProjectForm({
  customers,
  orders,
  packages,
  templates,
}: {
  customers: RefOption[];
  orders: OrderOption[];
  packages: RefOption[];
  templates: RefOption[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [customerId, setCustomerId] = useState("");
  const [orderId, setOrderId] = useState("");
  const [packageId, setPackageId] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [operationalReason, setOperationalReason] = useState("");

  // Orders belonging to the selected customer (commercial snapshot).
  const customerOrders = orders.filter((o) => o.customer_id === customerId);

  const hasCustomers = customers.length > 0;
  const hasOrders = orders.length > 0;
  const hasPackages = packages.length > 0;
  const hasTemplates = templates.length > 0;
  const canSubmitPrereqs = hasCustomers && hasOrders && hasPackages && hasTemplates;

  function handleCreate() {
    if (!customerId || !orderId || !packageId || !templateId || !slug.trim() || !title.trim() || !summary.trim() || operationalReason.trim().length < 10) {
      setError("Todos los campos son requeridos");
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await createProjectWithBrief({
        customerId,
        orderId,
        packageId,
        templateId,
        slug: slug.trim(),
        formAnswers: {},
        briefTitle: title.trim(),
        briefSummary: summary.trim(),
        briefContent: {},
        operationalReason: operationalReason.trim(),
      });
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.push(`/admin/projects/${result.data.projectId}`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {!hasCustomers && (
        <div role="alert" className="rounded-md border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30">
          <p className="text-sm font-medium text-amber-800 dark:text-amber-200">Aún no hay clientes</p>
          <p className="mt-1 text-sm text-amber-700 dark:text-amber-300">
            Crea el proyecto desde una solicitud calificada (
            <Link href="/admin/requests" className="underline hover:text-amber-900 dark:hover:text-amber-100">
              Solicitudes → Crear proyecto
            </Link>
            ) o añade un cliente primero. La creación directa requiere un cliente y una orden existentes (el RPC create_direct_project los exige).
          </p>
        </div>
      )}
      {!hasCustomers && !hasOrders ? null : !hasOrders ? (
        <div role="alert" className="rounded-md border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30">
          <p className="text-sm font-medium text-amber-800 dark:text-amber-200">Aún no hay órdenes</p>
          <p className="mt-1 text-sm text-amber-700 dark:text-amber-300">
            No hay órdenes para el cliente seleccionado. Crea el proyecto desde una{" "}
            <Link href="/admin/requests" className="underline hover:text-amber-900 dark:hover:text-amber-100">
              solicitud calificada
            </Link>{" "}
            — genera cliente, orden, proyecto y evento atómicamente.
          </p>
        </div>
      ) : null}
      {!hasPackages && (
        <div role="alert" className="rounded-md border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30">
          <p className="text-sm text-amber-700 dark:text-amber-300">Sin paquetes disponibles — verifica el seed de catálogo.</p>
        </div>
      )}
      {!hasTemplates && (
        <div role="alert" className="rounded-md border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30">
          <p className="text-sm text-amber-700 dark:text-amber-300">Sin plantillas disponibles — verifica el seed de catálogo.</p>
        </div>
      )}

    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleCreate();
      }}
      className="grid gap-4 sm:grid-cols-2"
    >
      <label className="block text-sm">
        <span className="font-medium text-zinc-700 dark:text-zinc-300">Cliente</span>
        <select
          value={customerId}
          onChange={(e) => {
            setCustomerId(e.target.value);
            setOrderId("");
            setPackageId("");
          }}
          className="mt-1 w-full rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700"
          required
          disabled={!hasCustomers}
        >
          <option value="">{hasCustomers ? "Selecciona un cliente" : "No hay clientes — usa Solicitudes"}</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        {!hasCustomers && <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">Crea primero una solicitud y conviértela en proyecto.</p>}
      </label>

      <label className="block text-sm">
        <span className="font-medium text-zinc-700 dark:text-zinc-300">Orden</span>
        <select
          value={orderId}
          onChange={(e) => {
            setOrderId(e.target.value);
            const order = orders.find((o) => o.id === e.target.value);
            setPackageId(order?.package_id ?? "");
          }}
          className="mt-1 w-full rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700"
          required
          disabled={!customerId || !hasOrders}
        >
          <option value="">{!hasOrders ? "No hay órdenes — usa Solicitudes" : "Selecciona una orden"}</option>
          {customerOrders.map((o) => (
            <option key={o.id} value={o.id}>
              {o.status} · {o.id.slice(0, 8)}
            </option>
          ))}
        </select>
        {hasCustomers && !hasOrders && <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">Sin órdenes registradas.</p>}
        {hasCustomers && hasOrders && customerId && customerOrders.length === 0 && (
          <p className="mt-1 text-xs text-zinc-500">Este cliente no tiene órdenes.</p>
        )}
      </label>

      <label className="block text-sm">
        <span className="font-medium text-zinc-700 dark:text-zinc-300">Paquete</span>
        <select
          value={packageId}
          onChange={(e) => setPackageId(e.target.value)}
          className="mt-1 w-full rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700"
          required
          disabled={!hasPackages}
        >
          <option value="">{hasPackages ? "Selecciona un paquete" : "Sin paquetes"}</option>
          {packages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>

      <label className="block text-sm">
        <span className="font-medium text-zinc-700 dark:text-zinc-300">Plantilla</span>
        <select
          value={templateId}
          onChange={(e) => setTemplateId(e.target.value)}
          className="mt-1 w-full rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700"
          required
          disabled={!hasTemplates}
        >
          <option value="">{hasTemplates ? "Selecciona una plantilla" : "Sin plantillas"}</option>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>

      <label className="block text-sm sm:col-span-2">
        <span className="font-medium text-zinc-700 dark:text-zinc-300">Razón operativa</span>
        <textarea value={operationalReason} onChange={(e) => setOperationalReason(e.target.value)} placeholder="Explica por qué este proyecto se crea sin una solicitud comercial" maxLength={500} rows={3} className="mt-1 w-full rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700" required />
      </label>

      <label className="block text-sm sm:col-span-2">
        <span className="font-medium text-zinc-700 dark:text-zinc-300">Slug del proyecto</span>
        <input
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          placeholder="ana-perez-boda"
          className="mt-1 w-full rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700"
          required
        />
      </label>

      <label className="block text-sm sm:col-span-2">
        <span className="font-medium text-zinc-700 dark:text-zinc-300">Título del brief</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Boda de Ana y Luis"
          maxLength={200}
          className="mt-1 w-full rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700"
          required
        />
      </label>

      <label className="block text-sm sm:col-span-2">
        <span className="font-medium text-zinc-700 dark:text-zinc-300">Resumen del brief</span>
        <textarea
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Celebración en Salón Central"
          maxLength={2000}
          rows={3}
          className="mt-1 w-full rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700"
          required
        />
      </label>

      <div className="flex flex-col gap-2 sm:col-span-2">
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={isPending || !canSubmitPrereqs}
            title={!canSubmitPrereqs ? "Faltan datos previos (cliente/orden/paquete/plantilla)" : undefined}
            className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900"
          >
            {isPending ? "Creando…" : "Crear proyecto"}
          </button>
          {error ? <span className="text-xs text-red-600">{error}</span> : null}
        </div>
        {!canSubmitPrereqs && (
          <p className="text-xs text-amber-600 dark:text-amber-400">
            La creación directa está deshabilitada hasta que existan cliente, orden, paquete y plantilla. Usa el flujo{" "}
            <Link href="/admin/requests" className="underline">
              Solicitudes → Crear proyecto
            </Link>{" "}
            para generar todo atómicamente.
          </p>
        )}
      </div>
    </form>
    </div>
  );
}
