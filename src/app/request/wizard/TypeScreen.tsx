"use client";

import { eventTypeForCard, TYPE_CARDS } from "@/lib/onboarding/wizard";
import type { EventType } from "@/lib/onboarding/types";
import { Button } from "@/components/ui/button";
import { OnboardingStep, StepHeader } from "@/components/onboarding/onboarding-primitives";

/**
 * Visual event-type selection screen (public R1, design D1).
 *
 * Five visual cards — Boda / Cumpleaños / XV años / Bautizo / Otro — with
 * stable e2e anchors (`type-card-{id}`). `bautizo` is a VISUAL alias of
 * `otro` (the DB enum has no bautizo; the base definition serves it). This is
 * the wizard's ONLY single-choice screen; the remaining steps group related
 * answers per section. Presentational: the shell owns the store write.
 */

type TypeScreenProps = {
  onSelect: (eventType: EventType) => void;
};

const CARD_DESCRIPTIONS: Record<string, string> = {
  boda: "Celebremos su historia",
  cumpleanos: "Una vuelta más al sol",
  xv: "Un día inolvidable",
  bautizo: "Un momento en familia",
  otro: "Cuéntanos tu idea",
};

export function TypeScreen({ onSelect }: TypeScreenProps) {
  function choose(cardId: string) {
    const eventType = eventTypeForCard(cardId);
    if (!eventType) return;
    onSelect(eventType);
  }

  return (
    <OnboardingStep data-testid="type-screen">
      <StepHeader title={<h2>¿Qué tipo de evento es?</h2>} description="Elige la opción que mejor describa tu celebración." />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        {TYPE_CARDS.map((card) => (
          <Button
            key={card.id}
            type="button"
            variant="outline"
            data-testid={`type-card-${card.id}`}
            onClick={() => choose(card.id)}
            className="group h-32 flex-col items-start justify-end gap-1 rounded-2xl p-4 text-left transition-all hover:-translate-y-0.5 hover:border-foreground/40 hover:bg-background hover:shadow-sm sm:h-36 sm:p-5"
          >
            <span className="text-base font-medium">{card.label}</span>
            <span className="text-wrap text-xs font-normal text-muted-foreground group-hover:text-foreground/70">
              {CARD_DESCRIPTIONS[card.id]}
            </span>
          </Button>
        ))}
      </div>
    </OnboardingStep>
  );
}
