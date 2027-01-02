import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SalesTerms } from "@/components/legal/SalesTerms";
import { legalSeller } from "@/lib/legal/seller";

// Not indexed: these pages carry the owner's personal details.
export const metadata: Metadata = { title: "Condiciones de venta | Novi", robots: { index: false, follow: true } };
export const dynamic = "force-dynamic";

export default function SalesTermsPage() {
  const seller = legalSeller();
  if (!seller) notFound();
  return <SalesTerms seller={seller} />;
}
