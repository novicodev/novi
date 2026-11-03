"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { createServiceRequestAsAdmin } from "@/lib/actions/service-request-admin";

type FormValues = {
  contactName: string;
  contactChannel: "whatsapp" | "email";
  contactValue: string;
  eventType: "boda" | "xv" | "cumpleanos" | "otro" | "first-communion";
  eventDate?: string;
  message?: string;
  status?: "new" | "contacted" | "qualified";
};

export function NewRequestForm() {
  const [result, setResult] = useState<{ id: string; public_ref: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: { contactChannel: "whatsapp", eventType: "boda", status: "new" },
  });

  const contactChannel = watch("contactChannel");

  function onSubmit(values: FormValues) {
    setError(null);
    startTransition(async () => {
      const res = await createServiceRequestAsAdmin({
        contactName: values.contactName,
        contactChannel: values.contactChannel,
        contactValue: values.contactValue,
        eventType: values.eventType,
        eventDate: values.eventDate || undefined,
        message: values.message || undefined,
        status: values.status || "new",
      });
      if (!res.success) {
        const messages: Record<string, string> = {
          UNAUTHORIZED: "No autorizado.",
          VALIDATION_ERROR: "Revisa los campos: nombre, canal y contacto son obligatorios.",
          DB_ERROR: "No se pudo guardar. Intenta de nuevo.",
          CONFIGURATION_ERROR: "Error de configuración.",
        };
        setError(messages[res.code] ?? "No se pudo guardar.");
        return;
      }
      setResult(res.data);
    });
  }

  if (result) {
    return (
      <div role="status" className="rounded-lg border bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
        <h2 className="text-lg font-semibold">Solicitud creada</h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Referencia: <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">{result.public_ref}</span>
        </p>
        <div className="mt-4 flex gap-3">
          <Link href={`/admin/requests/${result.id}`} className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900">
            Ver detalle
          </Link>
          <Link href="/admin/requests" className="rounded-md border px-4 py-2 text-sm dark:border-zinc-700">
            Volver al listado
          </Link>
          <button type="button" onClick={() => setResult(null)} className="rounded-md border px-4 py-2 text-sm dark:border-zinc-700">
            Crear otra
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="rounded-lg border bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm sm:col-span-2">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Nombre de contacto *</span>
          <input
            {...register("contactName", { required: "Requerido" })}
            placeholder="Ana Pérez"
            maxLength={100}
            className="mt-1 w-full rounded-md border px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
          {errors.contactName && <span className="mt-1 block text-xs text-red-600">{errors.contactName.message}</span>}
        </label>

        <label className="block text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Canal *</span>
          <select {...register("contactChannel")} className="mt-1 w-full rounded-md border px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900">
            <option value="whatsapp">WhatsApp</option>
            <option value="email">Email</option>
          </select>
        </label>

        <label className="block text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">{contactChannel === "email" ? "Email *" : "WhatsApp *"}</span>
          <input
            {...register("contactValue", { required: "Requerido" })}
            placeholder={contactChannel === "email" ? "cliente@ejemplo.com" : "+54 9 11 5555-0101"}
            maxLength={160}
            className="mt-1 w-full rounded-md border px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
          {errors.contactValue && <span className="mt-1 block text-xs text-red-600">{errors.contactValue.message}</span>}
        </label>

        <label className="block text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Tipo de evento *</span>
          <select {...register("eventType")} className="mt-1 w-full rounded-md border px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900">
            <option value="boda">Boda</option>
            <option value="xv">XV</option>
            <option value="cumpleanos">Cumpleaños</option>
            <option value="first-communion">Primera Comunión</option><option value="otro">Otro</option>
          </select>
        </label>

        <label className="block text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Fecha aproximada</span>
          <input type="date" {...register("eventDate")} className="mt-1 w-full rounded-md border px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900" />
          {errors.eventDate && <span className="mt-1 block text-xs text-red-600">{errors.eventDate.message}</span>}
        </label>

        <label className="block text-sm sm:col-span-2">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Mensaje</span>
          <textarea {...register("message")} maxLength={500} rows={3} placeholder="Notas del lead..." className="mt-1 w-full rounded-md border px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900" />
          <span className="mt-1 block text-xs text-zinc-500">Máx. 500 caracteres.</span>
        </label>

        <label className="block text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Estado inicial</span>
          <select {...register("status")} className="mt-1 w-full rounded-md border px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900">
            <option value="new">new</option>
            <option value="contacted">contacted</option>
            <option value="qualified">qualified</option>
          </select>
        </label>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </p>
      )}

      <div className="mt-6 flex items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900">
          {pending ? "Guardando…" : "Crear solicitud"}
        </button>
        <Link href="/admin/requests" className="text-sm underline text-zinc-500">Cancelar</Link>
      </div>
    </form>
  );
}
