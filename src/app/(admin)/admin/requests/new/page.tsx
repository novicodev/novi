import Link from "next/link";
import { NewRequestForm } from "./NewRequestForm";

export const dynamic = "force-dynamic";

export default function NewAdminRequestPage() {
  return (
    <div className="max-w-2xl space-y-6">
      <Link href="/admin/requests" className="text-sm underline">
        ← Solicitudes
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">Nueva solicitud</h1>
        <p className="mt-1 text-sm text-zinc-500">Registra un lead telefónico o referral sin pasar por la landing.</p>
      </div>
      <NewRequestForm />
    </div>
  );
}
