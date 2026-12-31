import { Check } from "lucide-react";

/** Phones read the current step and a bar; on a desk every step has its name. */
export function WizardProgress({ steps, index }: { steps: { id: string; label: string }[]; index: number }) {
  return (
    <nav aria-label="Progreso del formulario" className="onboarding-progress">
      <p className="flex justify-between gap-4 text-base"><span className="font-semibold">{steps[index].label}</span><span className="text-muted-foreground">{index + 1} de {steps.length}</span></p>
      <div className="flex gap-1.5" aria-hidden="true">{steps.map((step, position) => <span key={step.id} className={`h-1 flex-1 rounded-full ${position <= index ? "bg-primary" : "bg-border"}`} />)}</div>
    </nav>
  );
}

export function WizardSteps({ steps, index }: { steps: { id: string; label: string }[]; index: number }) {
  return (
    <ol aria-hidden="true" className="onboarding-steps">
      {steps.map((step, position) => (
        <li key={step.id} data-state={position < index ? "done" : position === index ? "current" : undefined}>
          <span>{position < index ? <Check strokeWidth={3} /> : position + 1}</span>{step.label}
        </li>
      ))}
    </ol>
  );
}
