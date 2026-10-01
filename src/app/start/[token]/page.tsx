import { getProjectOnboarding } from "@/lib/actions/project-onboarding";
import { CheckCircle2 } from "lucide-react";
import { ClientOnboardingForm } from "./ClientOnboardingForm";
import { ProductionOnboardingForm } from "./ProductionOnboardingForm";
import type { CommercialEntitlementId } from "@/lib/commercial/entitlements";

export const metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export const dynamic = "force-dynamic";

export default async function ClientOnboardingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const result = await getProjectOnboarding(token);
  if (!result.success) return <main className="mx-auto max-w-xl p-8"><h1 className="text-2xl font-semibold">Enlace no disponible</h1><p className="mt-3 text-muted-foreground">Solicita al equipo de Novi un enlace vigente.</p></main>;
  const data = result.data as {
    access: { status: string; revision: number; current_step?: string | null };
    event: { type?: string; form_answers?: Record<string, unknown> };
    brief?: { content?: Record<string, unknown> } | null;
    assets?: Array<{ id: string; filename: string; mime_type?: string; byte_size?: number; storage_path?: string }>;
    project?: { packages?: { capabilities?: string[] } | null };
    production?: boolean;
    catalogDesignId?: string | null;
    capabilities?: string[];
    entitlements?: CommercialEntitlementId[];
  };
  if (data.access.status === "completed") return <main className="landing novi-onboarding min-h-screen px-4 py-10 sm:py-16"><section className="mx-auto max-w-xl rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8"><div className="flex size-11 items-center justify-center rounded-full bg-muted text-foreground"><CheckCircle2 className="size-5" aria-hidden="true" /></div><p className="mt-5 text-sm font-medium text-muted-foreground">Novi</p><h1 className="mt-2 text-3xl font-medium tracking-tight">{data.production ? "Información recibida" : "Brief recibido"}</h1><p className="mt-3 leading-7 text-muted-foreground">Ya tenemos lo necesario para comenzar con la invitación.</p><div className="mt-8 border-t border-border pt-6"><h2 className="font-medium">¿Qué sigue?</h2><ol className="mt-4 grid gap-3 text-sm leading-6 text-muted-foreground"><li><span className="mr-3 font-medium text-foreground">1.</span>Revisamos la información</li><li><span className="mr-3 font-medium text-foreground">2.</span>Preparamos la primera propuesta</li><li><span className="mr-3 font-medium text-foreground">3.</span>Te contactamos para revisión</li></ol></div><p className="mt-8 text-sm leading-6 text-muted-foreground">Si luego recuerdas algún detalle, podrás comunicárselo al equipo de Novi.</p></section></main>;
  const capabilities = data.capabilities ?? [];
  return <main className="landing novi-onboarding min-h-screen px-4 py-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:py-8"><div className="mx-auto max-w-3xl">{data.production ? <ProductionOnboardingForm token={token} initial={data} /> : <ClientOnboardingForm token={token} initial={data} capabilities={capabilities} />}</div></main>;
}
