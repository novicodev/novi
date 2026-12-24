"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { fitUpload, MAX_UPLOAD_BYTES } from "@/lib/storage/fit-upload";
import { MAX_COP_AMOUNT } from "@/lib/payments/schemas";
import type { ProjectPaymentSummary } from "@/lib/payments/types";
import { registerManualPayment } from "@/lib/actions/manual-payments";

import { suggestedDeposit, type PaymentConfiguration } from "@/lib/payments/paymentConfiguration";

const RECEIPT_EXTENSIONS: Record<string, string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "application/pdf": ["pdf"],
};

const PAYMENT_TYPES = [
  ["deposit", "Anticipo"],
  ["balance", "Saldo"],
  ["full", "Pago completo"],
  ["addon", "Addon"],
  ["other", "Otro"],
] as const;

const PAYMENT_METHODS = [
  ["nequi", "Nequi"],
  ["daviplata", "Daviplata"],
  ["bancolombia", "Bancolombia"],
  ["cash", "Efectivo"],
  ["other", "Otro"],
] as const;

export function todayInBogota(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

export function formatCopInput(value: string): string {
  const digits = digitsOnly(value);
  return digits ? new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 }).format(Number(digits)) : "";
}

export function parseCopInput(value: string): number | null {
  const digits = digitsOnly(value);
  if (!digits) return null;
  const amount = Number(digits);
  return Number.isSafeInteger(amount) && amount > 0 && amount <= MAX_COP_AMOUNT ? amount : null;
}

function receiptError(file: File | null): string | null {
  if (!file || file.size <= 0) return "Adjunta un comprobante.";
  const extensions = RECEIPT_EXTENSIONS[file.type];
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!extensions || !extensions.includes(extension)) return "Usa un JPG, PNG, WebP o PDF válido.";
  // Photos are reduced on submit; a PDF cannot be.
  if (file.type === "application/pdf" && file.size > MAX_UPLOAD_BYTES) return "El PDF no puede superar 4 MB. Adjunta una foto o captura del comprobante.";
  return null;
}

function friendlyError(error: string): string {
  const messages: Record<string, string> = {
    INVALID_FILE: "El comprobante no es válido.",
    FILE_TOO_LARGE: "El comprobante no puede superar 10 MB.",
    INVALID_MIME_TYPE: "Usa un JPG, PNG, WebP o PDF válido.",
    INVALID_EXTENSION: "La extensión no coincide con el tipo de archivo.",
    INVALID_FILE_SIGNATURE: "El contenido del comprobante no coincide con su tipo.",
  };
  return messages[error] ?? error;
}

function createOperationId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function RegisterManualPaymentForm({
  projectId,
  paymentConfiguration = null,
  summary,
}: {
  projectId: string;
  paymentConfiguration?: PaymentConfiguration | null;
  summary: ProjectPaymentSummary | null;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const operationIdRef = useRef<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [pending, startTransition] = useTransition();
  const depositSuggestion = summary ? suggestedDeposit(paymentConfiguration, summary.paidAmount) : "";
  const [amount, setAmount] = useState(depositSuggestion);
  const [amountTouched, setAmountTouched] = useState(false);
  const [paymentType, setPaymentType] = useState("deposit");
  const [method, setMethod] = useState("nequi");
  const [paidAt, setPaidAt] = useState(todayInBogota);
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleTypeChange(value: string) {
    setPaymentType(value);
    if (value === "balance" && !amountTouched && summary?.balance !== null && summary?.balance !== undefined && summary.balance > 0) {
      setAmount(String(summary.balance));
    } else if (value !== "balance" && !amountTouched) {
      setAmount(value === "deposit" ? depositSuggestion : "");
    }
  }

  function handleReceiptChange(file: File | null) {
    const nextError = receiptError(file);
    setError(nextError);
    if (nextError || !file) {
      setReceipt(null);
      setPreviewUrl(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setReceipt(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function resetForm() {
    setAmount("");
    setAmountTouched(false);
    setPaymentType("deposit");
    setMethod("nequi");
    setPaidAt(todayInBogota());
    setReference("");
    setNotes("");
    setReceipt(null);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    operationIdRef.current = null;
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    const parsedAmount = parseCopInput(amount);
    const localReceiptError = receiptError(receipt);
    if (!parsedAmount) {
      setError("Ingresa un monto COP entero mayor que cero.");
      return;
    }
    if (!paidAt) {
      setError("Selecciona la fecha del pago.");
      return;
    }
    if (localReceiptError) {
      setError(localReceiptError);
      return;
    }
    if (!receipt) return;

    const operationId = operationIdRef.current ?? createOperationId();
    operationIdRef.current = operationId;
    const formData = new FormData();
    formData.set("projectId", projectId);
    formData.set("operationId", operationId);
    formData.set("amount", String(parsedAmount));
    formData.set("paymentType", paymentType);
    formData.set("method", method);
    formData.set("paidAt", `${paidAt}T12:00:00-05:00`);
    formData.set("reference", reference);
    formData.set("notes", notes);
    formData.set("receipt", receipt);

    startTransition(async () => {
      const sizeError = await fitUpload(formData, "receipt");
      if (sizeError) { setError(sizeError); return; }
      const result = await registerManualPayment(formData);
      if (!result.success) {
        setError(friendlyError(result.error));
        return;
      }
      resetForm();
      setSuccess(result.data.idempotent ? "Este pago ya estaba registrado." : "Pago registrado correctamente.");
      setExpanded(false);
      router.refresh();
    });
  }

  return (
    <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Registrar pago manual</h2>
          <p className="mt-1 text-xs text-zinc-500">El comprobante es obligatorio y queda privado para el equipo.</p>
        </div>
        <Button type="button" onClick={() => { if (!expanded && !amountTouched && paymentType === "deposit") setAmount(depositSuggestion); setExpanded((value) => !value); setError(null); }} aria-expanded={expanded}>
          {expanded ? "Cerrar formulario" : "Registrar pago"}
        </Button>
      </div>

      {success && <p role="status" className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300">{success}</p>}
      {expanded && (
        <form className="mt-5 space-y-4" onSubmit={handleSubmit} noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium" htmlFor="payment-amount">
              Monto (COP) *
              <Input
                id="payment-amount"
                className="mt-2"
                inputMode="numeric"
                value={formatCopInput(amount)}
                onChange={(event) => { setAmount(digitsOnly(event.target.value)); setAmountTouched(true); }}
                placeholder="50.000"
                aria-describedby="payment-amount-help"
                required
              />
              <span id="payment-amount-help" className="mt-1 block text-xs font-normal text-zinc-500">Acepta separadores como 50.000 o 50,000. {paymentType === "deposit" && depositSuggestion && "Monto sugerido según el pago acordado y los pagos confirmados; puedes editarlo."}</span>
            </label>
            <label className="text-sm font-medium" htmlFor="payment-type">
              Concepto *
              <select id="payment-type" className="mt-2 h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm dark:bg-input/30" value={paymentType} onChange={(event) => handleTypeChange(event.target.value)}>
                {PAYMENT_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium" htmlFor="payment-method">
              Método *
              <select id="payment-method" className="mt-2 h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm dark:bg-input/30" value={method} onChange={(event) => setMethod(event.target.value)}>
                {PAYMENT_METHODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium" htmlFor="payment-date">
              Fecha del pago *
              <Input id="payment-date" className="mt-2" type="date" value={paidAt} onChange={(event) => setPaidAt(event.target.value)} required />
            </label>
          </div>

          <label className="block text-sm font-medium" htmlFor="payment-receipt">
            Comprobante *
            <Input
              ref={fileInputRef}
              id="payment-receipt"
              className="mt-2 file:mr-3 file:rounded-md file:border-0 file:bg-zinc-100 file:px-2 file:py-1 file:text-xs dark:file:bg-zinc-800"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(event) => handleReceiptChange(event.target.files?.[0] ?? null)}
              required
            />
            <span className="mt-1 block text-xs font-normal text-zinc-500">JPG, PNG, WebP o PDF de hasta 4 MB. Las fotos grandes se ajustan al guardar.</span>
          </label>

          {receipt && previewUrl && (
            <div className="rounded-lg border p-3 dark:border-zinc-800">
              <div className="flex items-center justify-between gap-3">
                <p className="truncate text-xs font-medium">{receipt.name}</p>
                <button type="button" className="text-xs underline" onClick={() => handleReceiptChange(null)}>Quitar</button>
              </div>
              {receipt.type === "application/pdf" ? (
                <iframe title="Vista previa del comprobante" src={previewUrl} className="mt-3 h-64 w-full rounded border" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewUrl} alt="Vista previa del comprobante" className="mt-3 max-h-64 max-w-full rounded object-contain" />
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium" htmlFor="payment-reference">
              Referencia
              <Input id="payment-reference" className="mt-2" value={reference} onChange={(event) => setReference(event.target.value)} maxLength={160} placeholder="Opcional" />
            </label>
            <label className="text-sm font-medium" htmlFor="payment-notes">
              Notas
              <Textarea id="payment-notes" className="mt-2" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={2000} rows={2} placeholder="Opcional" />
            </label>
          </div>

          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={pending || !receipt || !!receiptError(receipt) || !parseCopInput(amount)}>
              {pending ? "Guardando…" : "Guardar pago"}
            </Button>
            <button type="button" className="text-sm underline" onClick={() => { resetForm(); setError(null); setExpanded(false); }}>Cancelar</button>
          </div>
        </form>
      )}
    </section>
  );
}
