import { getProjectOnboarding } from "@/lib/actions/project-onboarding";
import { ClientOnboardingForm } from "./ClientOnboardingForm";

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
  };
  if (data.access.status === "completed") return <main className="mx-auto max-w-xl p-8"><h1 className="text-2xl font-semibold">Brief recibido · listo para diseñar</h1><p className="mt-3 text-muted-foreground">El equipo de Novi ya puede comenzar el primer boceto. Los datos que falten por confirmar se gestionarán durante producción.</p></main>;
  const capabilities = data.project?.packages?.capabilities ?? [];
  return <main className="landing min-h-screen px-4 py-8"><div className="mx-auto max-w-3xl"><h1 className="text-3xl font-medium">Completa tu proyecto</h1><p className="mt-2 text-muted-foreground">Puedes guardar y continuar más tarde con este mismo enlace.</p><ClientOnboardingForm token={token} initial={data} capabilities={capabilities} /></div></main>;
}
