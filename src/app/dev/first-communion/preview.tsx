"use client";

import { ProductionOnboardingForm } from "@/app/start/[token]/ProductionOnboardingForm";

/** The real private wizard, using synthetic state and no server writes. */
export function FormPreview() {
  return <main className="landing novi-onboarding min-h-screen px-4 py-5 sm:py-8">
    <div className="mx-auto max-w-3xl">
      <ProductionOnboardingForm localPreview token="local-preview" initial={{
        access: { revision: 1 },
        event: { type: "first-communion", form_answers: { type: "first-communion", celebrationMoments: "both" } },
        catalogDesignId: "luz-de-gracia",
        capabilities: [],
        assets: [],
      }} />
    </div>
  </main>;
}
