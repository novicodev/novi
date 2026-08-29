"use client";

import { eventTypeForCard, TYPE_CARDS } from "@/lib/onboarding/wizard";
import type { EventType } from "@/lib/onboarding/types";
import { Button } from "@/components/ui/button";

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

export function TypeScreen({ onSelect }: TypeScreenProps) {
  function choose(cardId: string) {
    const eventType = eventTypeForCard(cardId);
    if (!eventType) return;
    onSelect(eventType);
  }

  return (
    <section className="flex flex-col gap-6" data-testid="type-screen">
      <header className="flex flex-col gap-2">
        <h2 className="text-2xl font-medium">¿Qué tipo de evento es?</h2>
        <p className="text-sm text-muted-foreground">Elige la opción que mejor describa tu celebración.</p>
      </header>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {TYPE_CARDS.map((card) => (
          <Button
            key={card.id}
            type="button"
            variant="outline"
            data-testid={`type-card-${card.id}`}
            onClick={() => choose(card.id)}
            className="h-28 flex-col gap-1 text-base font-medium"
          >
            <span>{card.label}</span>
          </Button>
        ))}
      </div>
    </section>
  );
}