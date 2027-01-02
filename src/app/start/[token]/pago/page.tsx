import { redirect } from "next/navigation";
import { FormShell } from "@/components/onboarding/FormShell";
import { OnboardingTitle } from "@/components/onboarding/onboarding-primitives";
import { startWompiPayment } from "@/lib/actions/wompi-payment";
import { onboardingPath } from "@/lib/onboarding/access";
import { paymentPath } from "@/lib/payments/paymentLink";
import { loadPublicPayment } from "@/lib/payments/publicPayment";
import { legalSeller } from "@/lib/legal/seller";
import { PaymentView } from "./PaymentView";

export const metadata = { title: "Pago | Novi", robots: { index: false, follow: false }, referrer: "no-referrer" as const };
export const dynamic = "force-dynamic";

export default async function PaymentPage({ params, searchParams }: {
  params: Promise<{ token: string }>; searchParams: Promise<{ id?: string | string[] }>;
}) {
  const [{ token }, { id }] = await Promise.all([params, searchParams]);
  const result = await loadPublicPayment(token, typeof id === "string" ? id : undefined);
  if (result.state === "settled") redirect(paymentPath(token));
  if (result.state === "unavailable") return <FormShell narrow>
    <OnboardingTitle lead="Enlace" accent="no disponible" description="Escríbenos y te damos un enlace vigente." />
  </FormShell>;
  return <FormShell><PaymentView payment={result.payment} formPath={onboardingPath(token)} pay={startWompiPayment.bind(null, token)} terms={legalSeller() !== null} /></FormShell>;
}
