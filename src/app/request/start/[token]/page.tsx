import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getRequestIntake } from "@/lib/actions/request-intake";

export const metadata: Metadata = { title: "Tu solicitud — Novi", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default async function RequestIntakePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const result = await getRequestIntake(token);
  if (!result.success) notFound();
  if (result.data.promoted) redirect(`/start/${token}`);
  return <main className="novi-onboarding mx-auto flex min-h-screen max-w-3xl flex-col gap-4 px-4 py-8 sm:px-8">
    <h1 className="text-2xl font-medium">Tu solicitud está en revisión</h1>
    <p>Referencia: {result.data.reference}</p>
    <p>{({ active: "Borrador recibido", submitted: "Información recibida", promoted: "Pedido confirmado; activación privada pendiente", expired: "Borrador histórico conservado", revoked: "Acceso anterior revocado; información conservada" } as Record<string,string>)[result.data.status] ?? "Pendiente de confirmación"}</p>
    <p>Conservamos los datos y archivos que ya enviaste. Novi te contactará para confirmar alcance, valor y pago o anticipo. Después habilitaremos tu formulario privado.</p>
  </main>;
}
