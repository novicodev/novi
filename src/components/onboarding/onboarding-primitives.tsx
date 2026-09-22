import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type OnboardingStepProps = React.ComponentPropsWithoutRef<"section"> & {
  children: ReactNode;
};

export function OnboardingStep({ className, children, ...props }: OnboardingStepProps) {
  return (
    <section
      className={cn("onboarding-step flex w-full max-w-2xl flex-col gap-7", className)}
      {...props}
    >
      {children}
    </section>
  );
}

export function StepHeader({
  eyebrow,
  title,
  description,
  className,
}: {
  eyebrow?: ReactNode;
  title?: ReactNode;
  description?: ReactNode;
  className?: string;
}) {
  if (!eyebrow && !title && !description) return null;

  return (
    <header className={cn("onboarding-step-header flex max-w-2xl flex-col gap-2", className)}>
      {eyebrow && <p className="onboarding-step-eyebrow">{eyebrow}</p>}
      {title && <div className="onboarding-step-title">{title}</div>}
      {description && <div className="onboarding-step-description">{description}</div>}
    </header>
  );
}

export function OnboardingFormSection({
  title,
  description,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("onboarding-form-section flex flex-col gap-4", className)}>
      <header className="flex flex-col gap-1">
        <h3 className="onboarding-form-section-title">{title}</h3>
        {description && <p className="onboarding-form-section-description">{description}</p>}
      </header>
      {children}
    </section>
  );
}

export function OnboardingActionBar({
  onBack,
  nextLabel = "Continuar",
  backLabel = "Volver",
  nextDisabled,
  backDisabled,
  nextType = "button",
  onNext,
  nextTestId,
}: {
  onBack: () => void;
  nextLabel?: string;
  backLabel?: string;
  nextDisabled?: boolean;
  backDisabled?: boolean;
  nextType?: "button" | "submit";
  onNext?: () => void;
  nextTestId?: string;
}) {
  return (
    <div className="onboarding-action-bar flex items-center justify-between gap-4">
      <Button type="button" variant="ghost" onClick={onBack} disabled={backDisabled}>
        {backLabel}
      </Button>
      <Button type={nextType} onClick={onNext} disabled={nextDisabled} data-testid={nextTestId}>
        {nextLabel}
      </Button>
    </div>
  );
}
