"use client";

import { FormShell } from "@/components/onboarding/FormShell";
import { ProductionOnboardingForm } from "@/app/start/[token]/ProductionOnboardingForm";

/** The real private wizard, using synthetic state and no server writes. */
export function FormPreview() {
  return <FormShell>
      <ProductionOnboardingForm localPreview token="local-preview" initial={{
        access: { revision: 1 },
        event: { type: "first-communion", form_answers: { type: "first-communion", celebrationMoments: "both" } },
        catalogDesignId: "luz-de-gracia",
        capabilities: [],
        assets: [],
      }} />
  </FormShell>;
}
