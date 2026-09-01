"use client";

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

  // Orders belonging to the selected customer (commercial snapshot).
  const customerOrders = orders.filter((o) => o.customer_id === customerId);

  function handleCreate() {
    if (!customerId || !orderId || !packageId || !templateId || !slug.trim() || !title.trim() || !summary.trim()) {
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
        >
          <option value="">Selecciona un cliente</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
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
          disabled={!customerId}
        >
          <option value="">Selecciona una orden</option>
          {customerOrders.map((o) => (
            <option key={o.id} value={o.id}>
              {o.status} · {o.id.slice(0, 8)}
            </option>
          ))}
        </select>
      </label>

      <label className="block text-sm">
        <span className="font-medium text-zinc-700 dark:text-zinc-300">Paquete</span>
        <select
          value={packageId}
          onChange={(e) => setPackageId(e.target.value)}
          className="mt-1 w-full rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700"
          required
        >
          <option value="">Selecciona un paquete</option>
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
        >
          <option value="">Selecciona una plantilla</option>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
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

      <div className="flex items-center gap-3 sm:col-span-2">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900"
        >
          {isPending ? "Creando…" : "Crear proyecto"}
        </button>
        {error ? <span className="text-xs text-red-600">{error}</span> : null}
      </div>
    </form>
  );
}