import { notFound } from "next/navigation";
import { listOrganizerAccounts } from "@/lib/actions/organizer-accounts";
import { OrganizerAccountsClient } from "./OrganizerAccountsClient";

export const dynamic = "force-dynamic";

export default async function OrganizerAccountsPage() {
  const result = await listOrganizerAccounts();
  if (!result.success && result.code === "UNAUTHORIZED") notFound();
  if (!result.success) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">Error al cargar accesos: {result.error}</p>;
  }
  return <OrganizerAccountsClient accounts={result.data} />;
}
