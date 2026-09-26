import Link from "next/link";

/**
 * Irregular 12-col gallery (public-landing R5 gallery scenario).
 * Uneven spans (5/4/3 + 3/4/5 across two rows) collapse to full-width
 * on narrow viewports. Cells are colored ONLY with monochrome
 * gradients derived from the four landing vars — the moodboard's
 * pink/orange/olive accent fills are superseded by the no-accent
 * verdict for this surface.
 */
const CELLS = [
  {
    label: "XV años",
    span: "md:col-span-5 md:row-span-2",
    fill: "bg-gradient-to-br from-[var(--line)] to-[var(--muted-warm)]",
    text: "text-[var(--ink)]",
  },
  {
    label: "Boda",
    span: "md:col-span-4",
    fill: "bg-[var(--ink)]",
    text: "text-[var(--ivory)]",
  },
  {
    label: "Cumple 30",
    span: "md:col-span-3",
    fill: "bg-[var(--muted-warm)]",
    text: "text-[var(--ivory)]",
  },
  {
    label: "Bautismo",
    span: "md:col-span-3",
    fill: "bg-[var(--ivory)] border border-[var(--line)]",
    text: "text-[var(--ink)]",
  },
  {
    label: "Evento",
    span: "md:col-span-4",
    fill: "bg-gradient-to-br from-[var(--muted-warm)] to-[var(--ink)]",
    text: "text-[var(--ivory)]",
  },
  {
    label: "Aniversario",
    span: "md:col-span-5",
    fill: "bg-[var(--line)]",
    text: "text-[var(--ink)]",
  },
];

export function GalleryGrid() {
  return (
    <section data-reveal aria-label="Universos de invitaciones" className="py-16 md:py-24">
      <p className="mb-8 text-sm uppercase tracking-[0.28em] text-[var(--muted-warm)]">
        07 · Galería — cada evento empieza diferente
      </p>
      <div className="grid grid-cols-12 gap-4 md:gap-5">
        {CELLS.map((cell) => (
          <div
            key={cell.label}
            className={[
              "col-span-12 min-h-[150px] p-5 flex items-end text-[11px] uppercase tracking-[0.26em]",
              cell.span,
              cell.fill,
              cell.text,
            ].join(" ")}
          >
            {cell.label}
          </div>
        ))}
      </div>
      <div className="mt-8 text-right">
        <Link
          href="/invitaciones"
          className="inline-flex min-h-12 items-center border-b border-[var(--ink)] text-xs font-semibold uppercase tracking-[0.18em] transition-opacity hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ink)] motion-reduce:transition-none"
        >
          Explorar diseños <span aria-hidden="true" className="ml-3">↗</span>
        </Link>
      </div>
    </section>
  );
}
