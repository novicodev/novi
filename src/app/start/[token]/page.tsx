import { getProjectOnboarding } from "@/lib/actions/project-onboarding";
import { Check } from "lucide-react";
import { redirect } from "next/navigation";
import { hasPaymentLink } from "@/lib/payments/publicPayment";
import { paymentPath } from "@/lib/payments/paymentLink";
import { FormShell } from "@/components/onboarding/FormShell";
import { OnboardingTitle } from "@/components/onboarding/onboarding-primitives";
import { ClientOnboardingForm } from "./ClientOnboardingForm";
import { ProductionOnboardingForm } from "./ProductionOnboardingForm";
import { legalSeller } from "@/lib/legal/seller";
import type { CommercialEntitlementId } from "@/lib/commercial/entitlements";

export const metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export const dynamic = "force-dynamic";

export default async function ClientOnboardingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const result = await getProjectOnboarding(token);
  // The same link pays first and opens the form later.
  if (!result.success && result.code === "NOT_FOUND" && await hasPaymentLink(token)) redirect(paymentPath(token));
  if (!result.success) return <FormShell narrow><OnboardingTitle lead="Enlace" accent="no disponible" description="Solicita al equipo de Novi un enlace vigente." /></FormShell>;
  const data = result.data as {
    access: { id: string; status: string; revision: number; current_step?: string | null };
    event: { type?: string; form_answers?: Record<string, unknown> };
    brief?: { content?: Record<string, unknown> } | null;
    assets?: Array<{ id: string; filename: string; mime_type?: string; byte_size?: number; storage_path?: string }>;
      production?: boolean;
    catalogDesignId?: string | null;
    capabilities?: string[];
    entitlements?: CommercialEntitlementId[];
  };
  if (data.access.status === "completed") return <FormShell narrow>
    <div className="flex flex-col gap-8">
      <span className="flex h-20 w-16 items-end justify-center rounded-t-full rounded-b-lg bg-primary pb-5 text-primary-foreground"><Check className="size-7" aria-hidden="true" /></span>
      <OnboardingTitle lead={data.production ? "Información" : "Brief"} accent={data.production ? "recibida" : "recibido"} description="Ya tenemos lo necesario para comenzar con la invitación." />
      <section className="onboarding-form-section">
        <h2 className="onboarding-form-section-title">¿Qué sigue?</h2>
        <ol className="mt-4 flex flex-col gap-3">{["Revisamos la información.", "Preparamos la primera propuesta.", "Te escribimos para que la revises."].map((text, index) => <li key={text} className="flex gap-3"><span className="font-semibold text-primary">{index + 1}</span>{text}</li>)}</ol>
      </section>
      <p className="text-muted-foreground">Si recuerdas algún detalle, cuéntaselo al equipo de Novi.</p>
    </div>
  </FormShell>;
  return <FormShell>{data.production ? <ProductionOnboardingForm token={token} initial={data} terms={legalSeller() !== null} /> : <div className="mx-auto max-w-3xl"><ClientOnboardingForm token={token} initial={data} capabilities={data.capabilities ?? []} /></div>}</FormShell>;
}
