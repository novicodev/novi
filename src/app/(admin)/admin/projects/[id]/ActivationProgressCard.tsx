"use client";

import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { activationProgress, type ActivationEvidence } from "@/lib/payments/activationProgress";
import type { ProjectPaymentSummary } from "@/lib/payments/types";

const money = (value: number | null | undefined) => value == null ? "Por definir" : new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(value);
const actions = {
  reload: "Recarga para verificar pagos, alcance y acceso.",
  scope: "Revisar alcance y precio: confirma el pedido vigente y sus vínculos; un pedido cancelado no permite habilitar el formulario.",
  payment: "Registrar pago confirmado para cubrir el faltante o revisar una excepción de pago con motivo auditado.",
  review: "Revisar condición comercial: el pago cubre el umbral, pero la comprobación del servidor aún bloquea el acceso.",
  activate: "Habilitar formulario mediante una acción explícita. El servidor volverá a comprobar la revisión y las condiciones actuales.",
  access: "Gestionar acceso existente: compartir el enlace emitido, reabrir, revocar o generar uno nuevo.",
};

export function ActivationProgressCard({ evidence, summary, error, hasAccess, onPayments, onAccess }: {
  evidence: ActivationEvidence | null; summary: ProjectPaymentSummary | null; error: string | null;
  hasAccess: boolean; onPayments: () => void; onAccess: () => void;
}) {
  const progress = activationProgress(evidence, summary?.paidAmount ?? null, hasAccess);
  return <Card role="region" aria-label="Pago y formulario">
    <CardHeader><CardTitle><h2>Pago y formulario privado</h2></CardTitle></CardHeader>
    <CardContent className="flex flex-col gap-3">
    <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
      <div><dt>Total vigente</dt><dd>{money(evidence?.total)}</dd></div>
      <div><dt>Pagos confirmados</dt><dd>{summary ? money(summary.paidAmount) : "Por confirmar"}</dd></div>
      <div><dt>Umbral para iniciar</dt><dd>{money(progress.threshold)}</dd></div>
      <div><dt>Faltante para iniciar</dt><dd>{progress.missing === null ? "Por confirmar" : money(progress.missing)}</dd></div>
      <div><dt>Saldo total</dt><dd>{money(summary?.balance)}</dd></div>
    </dl>
    <p className="text-xs text-muted-foreground">El umbral corresponde al pedido completo; no reparte pagos entre extras. Un pago registrado a mano no habilita el formulario por sí solo.</p>
    {error ? <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert> : <p className="text-sm">Próxima acción: {actions[progress.next]}</p>}
    </CardContent>
    <CardFooter className="flex-wrap gap-3">
      <Button type="button" variant="link" onClick={onPayments} className="min-h-11">Ir a Pagos</Button>
      <Button type="button" variant="link" onClick={onAccess} className="min-h-11">Gestionar formulario</Button>
    </CardFooter>
  </Card>;
}
