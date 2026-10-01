import { createClient } from "@/lib/supabase/server";
import { ResumeAccess } from "./ResumeAccess";
import { RequestedServices } from "./RequestedServices";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getRequestIntake } from "@/lib/actions/request-intake";
import { ProductionOnboardingForm } from "@/app/start/[token]/ProductionOnboardingForm";
import { COMMERCIAL_ADDONS } from "@/lib/commercial/addons";

export const metadata: Metadata = { title: "Tu solicitud — Novi", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default async function RequestIntakePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const result = await getRequestIntake(token);
  if (!result.success) notFound();
  if (result.data.promoted) redirect(`/start/${token}`);
  const draft = result.data;
  const { data: packages } = await (await createClient()).from("packages").select("id,name").order("name");
  return <main className="novi-onboarding mx-auto min-h-screen max-w-3xl px-4 py-8 sm:px-8">
    <p className="text-sm">Referencia: {draft.reference}</p>
    {draft.submitted ? <div role="status" className="mt-8 space-y-4"><h1 className="text-2xl font-medium">Recibimos tu solicitud</h1><p>Novi revisará tu información y confirmará el alcance y precio antes de producir la invitación.</p><p>Servicios solicitados: {COMMERCIAL_ADDONS.filter((addon) => draft.requestedAddons.includes(addon.id)).map((addon) => addon.label).join(" · ") || "Sin adicionales"}.</p></div> : <>
      <ResumeAccess />
      <p className="mt-4 text-sm text-muted-foreground">Los servicios adicionales se configuran después de que Novi confirme su contratación.</p>
      <RequestedServices key={`intent-${draft.initial.access.revision}`} token={token} revision={draft.initial.access.revision} packageId={draft.requestedPackageId} addonIds={draft.requestedAddons} packages={packages ?? []} />
      <ProductionOnboardingForm key={draft.initial.access.revision} token={token} initial={draft.initial} mode="request" />
    </>}
  </main>;
}
