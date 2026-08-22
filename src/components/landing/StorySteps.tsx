/**
 * Editorial story steps (public-landing R5 "Story steps editorial layout").
 * Three numbered steps — Cuéntanos → Creamos → Compártela — laid out in
 * an alternating grid: odd steps place the numeral on the left, even steps
 * flip the order. Numeral glyphs are outlined via `-webkit-text-stroke`
 * (no cards, no bordered boxes — the editorial look is typographic only).
 * Serif-italic accents on key words use `--font-instrument-serif`.
 * Server Component: zero "use client" (R6).
 */
const STEPS = [
  {
    num: "01",
    title: "Cuéntanos",
    body: "Describe tu evento — tipo, tono, detalles que lo hacen único.",
    accent: "único",
  },
  {
    num: "02",
    title: "Creamos",
    body: "Diseñamos la invitación editorial a partir de tu visión.",
    accent: "visión",
  },
  {
    num: "03",
    title: "Compártela",
    body: "Publica y comparte el enlace con tus invitados.",
    accent: "invitados",
  },
];

export function StorySteps() {
  return (
    <section
      data-reveal
      aria-label="Cómo funciona"
      className="py-16 md:py-24"
    >
      <p className="mb-12 text-sm uppercase tracking-[0.28em] text-[var(--muted-warm)]">
        04 · Cómo funciona — tres pasos
      </p>

      <div className="flex flex-col gap-16 md:gap-20">
        {STEPS.map((step, idx) => {
          const reversed = idx % 2 === 1;
          return (
            <div
              key={step.num}
              className={[
                "grid grid-cols-1 md:grid-cols-[auto_1fr] items-baseline gap-6 md:gap-12",
                reversed ? "md:[direction:rtl]" : "",
              ].join(" ")}
            >
              <span
                className="text-7xl font-bold uppercase leading-none md:text-9xl [-webkit-text-stroke:1.5px_var(--ink)] text-transparent select-none"
                aria-hidden
              >
                {step.num}
              </span>

              <div className={reversed ? "md:[direction:ltr]" : ""}>
                <h3 className="text-2xl font-medium tracking-tight md:text-3xl">
                  {step.title}
                </h3>
                <p className="mt-3 text-base leading-relaxed text-[var(--muted-warm)] md:text-lg">
                  {step.body.split(step.accent).map((part, i, arr) =>
                    i < arr.length - 1 ? (
                      <span key={i}>
                        {part}
                        <em className="font-normal italic not-italic [font-family:var(--font-instrument-serif)] text-[var(--ink)]">
                          {step.accent}
                        </em>
                      </span>
                    ) : (
                      <span key={i}>{part}</span>
                    ),
                  )}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
