"use client";

import { FormShell } from "@/components/onboarding/FormShell";
import { ProductionOnboardingForm } from "@/app/start/[token]/ProductionOnboardingForm";

/** The real wizard of a wedding with this design, using synthetic state and no server writes. */
export function FormPreview() {
  return <FormShell>
      <ProductionOnboardingForm localPreview token="local-preview" initial={{
        access: { revision: 1 },
        event: { type: "boda", form_answers: { type: "boda", coupleNames: "Elena y Tomás", date: "2027-11-13", ceremonyType: "none", location: "Casa Alhelí", address: "Carrera de muestra 18, Medellín", time: "18:30" } },
        catalogDesignId: "azahar",
        capabilities: [],
        assets: [],
      }} />
  </FormShell>;
}
