import type { summarizeGuests } from "@/lib/organizer/guests";

const invitations = (count: number) => `${count} ${count === 1 ? "invitación" : "invitaciones"}`;

/** What a host asks every day: how many people come, and how many have not answered. */
export function GuestSummary({ summary: { seats, total, people, ...count } }: { summary: ReturnType<typeof summarizeGuests> }) {
  const share = (value: number) => ({ width: `${seats ? (value / seats) * 100 : 0}%` });
  return (
    <section aria-label="Resumen de invitados" className="rounded-2xl border bg-card p-5 sm:p-6">
      <dl className="grid grid-cols-3 gap-x-4 gap-y-5 sm:grid-cols-[1.4fr_1fr_1fr]">
        <div className="col-span-3 sm:col-span-1">
          <dt className="text-sm text-muted-foreground">Personas confirmadas</dt>
          <dd className="mt-1 font-[family-name:var(--font-fraunces)] text-5xl leading-none tabular-nums text-primary">
            {people.confirmed}
          </dd>
        </div>
        {(
          [
            ["Por responder", people.pending, count.pending],
            ["No asistirán", people.declined, count.declined],
          ] as const
        ).map(([label, value, records]) => (
          <div key={label} className="col-span-1">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums" title={invitations(records)}>
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <div aria-hidden="true" className="mt-5 flex h-2 overflow-hidden rounded-full bg-muted">
        <span className="bg-success" style={share(people.confirmed)} />
        <span className="bg-muted-foreground/40" style={share(people.declined)} />
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        {seats} {seats === 1 ? "cupo" : "cupos"} en {invitations(total)}
      </p>
    </section>
  );
}
