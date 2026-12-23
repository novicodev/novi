import type { Metadata } from "next";
import { CommercialLanding } from "@/components/landing/CommercialLanding";
import { BASE_INVITATION } from "@/lib/commercial/pricing";
import { formatAddonPrice } from "@/lib/commercial/addons";

const description = `Invitaciones digitales desde ${formatAddonPrice(BASE_INVITATION.price)} COP. Explora diseños reales, personaliza los detalles de tu evento y agrega solo los extras que quieras.`;

export const metadata: Metadata = {
  title: "Novi — Invitaciones digitales para tu celebración",
  description,
  openGraph: {
    title: "Novi — Invitaciones digitales para tu celebración",
    description,
    locale: "es_CO",
    type: "website",
    images: ["/brand/og.png"],
  },
};

export default function LandingPage() {
  return <CommercialLanding />;
}
