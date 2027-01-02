import Link from "next/link";
import { Check, Clock } from "lucide-react";
import { CoverLayout, DesignCover } from "@/components/onboarding/FormShell";
import { OnboardingTitle } from "@/components/onboarding/onboarding-primitives";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatAddonPrice } from "@/lib/commercial/addons";
import type { PublicPayment } from "@/lib/payments/publicPayment";
import { PayButton, type PayAction } from "./PayButton";
import { RefreshWhilePending } from "./RefreshWhilePending";

const DUE_LABEL: Record<PublicPayment["paymentType"], string> = {
  full: "Pagas ahora", deposit: "Anticipo para empezar", balance: "Saldo por pagar",
};

const SETTLED: Record<PublicPayment["form"], string> = {
  none: "Gracias. Te escribiremos para que nos cuentes los detalles de tu evento.",
  open: "Gracias. Ahora cuéntanos los detalles de tu evento. Puedes parar y seguir después desde este mismo enlace.",
  completed: "Gracias. Ya tenemos tu información y estamos con tu invitación.",
  sent: "Gracias. Sigue con el enlace del formulario que te enviamos, o escríbenos si no lo tienes.",
};

/** What the client sees before, during and after paying. It holds no private data beyond their own order. */
export function PaymentView({ payment, formPath, pay, terms }: { payment: PublicPayment; formPath: string; pay: PayAction; terms: boolean }) {
  const { notice, due, paid } = payment;
  const waiting = notice === "checking";
  const settled = due <= 0;
  const canPay = !settled && !waiting && notice !== "review";
  const content = <div className="flex flex-col gap-8">
    {settled ? <>
      <span className="flex h-20 w-16 items-end justify-center rounded-t-full rounded-b-lg bg-primary pb-5 text-primary-foreground"><Check className="size-7" aria-hidden="true" /></span>
      <OnboardingTitle lead="Pago" accent="recibido" description={SETTLED[payment.form]} />
      {payment.form === "open" && <Link data-slot="button" href={formPath} className={cn(buttonVariants({ size: "lg" }), "min-h-12 w-full text-base")}>Llenar el formulario</Link>}
    </> : waiting ? <>
      <span className="flex h-20 w-16 items-end justify-center rounded-t-full rounded-b-lg bg-muted pb-5 text-primary"><Clock className="size-7" aria-hidden="true" /></span>
      <OnboardingTitle lead="Estamos confirmando" accent="tu pago" description="Con PSE puede tardar unos minutos. No pagues otra vez: esta página cambia sola cuando el banco responda." />
      <RefreshWhilePending />
    </> : <OnboardingTitle lead={payment.paymentType === "balance" && paid > 0 ? "Paga el saldo de" : "Paga"} accent="tu invitación" description={payment.eventName || undefined} />}

    {!settled && !waiting && payment.form === "open" && <div className="onboarding-note flex flex-col items-start gap-1">
      <p>Recibimos tu anticipo. Ya puedes contarnos los detalles de tu evento.</p>
      <Link href={formPath} className="onboarding-link">Llenar el formulario</Link>
    </div>}
    {notice === "declined" && !settled && <p role="status" className="onboarding-note">Tu último pago no se aprobó. Puedes intentarlo de nuevo o elegir otro medio de pago.</p>}
    {notice === "slow" && !settled && <p role="status" className="onboarding-note">Tu pago anterior sigue sin confirmarse. Revisa en tu banco si te lo cobraron antes de pagar otra vez.</p>}
    {notice === "review" && <p role="status" className="onboarding-note">Recibimos un pago que debemos revisar. Te escribiremos pronto; no pagues otra vez.</p>}

    <section aria-label="Tu pedido" className="onboarding-form-section flex flex-col">
      <h2 className="onboarding-form-section-title">Tu pedido</h2>
      <dl className="flex flex-col gap-2">
        {payment.lines.map((line) => <Row key={line.label} label={line.label} amount={line.amount} />)}
        <Row label="Total" amount={payment.total} strong={payment.paymentType === "full" || settled} />
        {paid > 0 && <Row label="Ya pagaste" amount={paid} />}
        {!settled && payment.paymentType !== "full" && <Row label={DUE_LABEL[payment.paymentType]} amount={due} strong />}
      </dl>
    </section>

    {canPay && !terms && <p role="status" className="onboarding-note">El pago en línea no está disponible por ahora. Escríbenos y te ayudamos.</p>}
    {canPay && terms && <section aria-label="Pagar" className="flex flex-col gap-4">
      <p>Recibes tu invitación en 1 a 2 días hábiles desde que envías tus datos y fotos.{(payment.form === "none" || payment.form === "open") && " Si te arrepientes antes de enviarlos, te devolvemos todo tu dinero. Después no, porque ya empezamos a hacerla."}</p>
      <PayButton pay={pay} label={`Pagar ${formatAddonPrice(due)} con Wompi`} />
      <p className="text-[.9375rem] text-muted-foreground">Eliges el medio de pago en la página de Wompi y luego vuelves aquí. Novi no ve ni guarda los datos de tu tarjeta o de tu banco. <Link href="/privacidad" className="underline underline-offset-4">Privacidad</Link></p>
    </section>}
  </div>;
  return payment.design ? <CoverLayout cover={<DesignCover design={payment.design} />}>{content}</CoverLayout> : <div className="mx-auto max-w-xl">{content}</div>;
}

function Row({ label, amount, strong = false }: { label: string; amount: number; strong?: boolean }) {
  return <div className={strong ? "mt-1 flex justify-between gap-3 border-t border-border pt-3 text-[1.125em] font-semibold" : "flex justify-between gap-3"}>
    <dt>{label}</dt><dd className="shrink-0">{amount < 0 ? `-${formatAddonPrice(-amount)}` : formatAddonPrice(amount)}</dd>
  </div>;
}
