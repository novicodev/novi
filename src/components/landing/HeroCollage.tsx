import {
  MiniEditorial,
  MiniXV,
  MiniPhoto,
  MiniMinimal,
  MiniEditorialBautismo,
  MiniXVCumple,
} from "./minis";

/**
 * Hero collage (public-landing R4).
 * Two-layer crossfade target: `.hero-layer-a` / `.hero-layer-b` are
 * picked up by the `landing-swap` / `landing-swap-back` keyframes in
 * globals.css. Each layer holds THREE individually-positioned single minis
 * in the moodboard's slots — left-top (rotate -6deg), right-mid (rotate
 * +5deg, z2), left-bottom (rotate -2deg, z3) — so the crossfade reads as
 * "la marca permanece, los eventos cambian": Layer B shows DIFFERENT events
 * (Jazz night / Emma bautismo / MARTÍN 40) in the same frames. The claim is
 * verbatim — "algo especial" wrapped in a serif-italic `<em>` for the
 * punctual accent. The kicker is static (no per-state captions; client-
 * driven cycling is out of scope). Grid collapses ≤860px via Tailwind's md:
 * breakpoint (moodboard was 860px; md:768 is the next standard step inward —
 * accepted snap).
 */
export function HeroCollage() {
  return (
    <section
      data-reveal
      aria-labelledby="landing-claim"
      className="py-16 md:py-24"
    >
      <div className="grid grid-cols-1 md:grid-cols-[1.15fr_0.85fr] items-center gap-8 md:gap-16">
        <div>
          <p className="text-sm uppercase tracking-[0.28em] text-[var(--muted-warm)]">
            la marca permanece, los eventos cambian
          </p>
          <h1
            id="landing-claim"
            className="mt-6 text-4xl font-medium leading-tight tracking-tight md:text-6xl"
          >
            Tu evento merece{" "}
            <em className="font-normal italic [font-family:var(--font-instrument-serif)]">
              algo especial
            </em>{" "}
            desde el principio.
          </h1>
        </div>

        <div className="relative aspect-[4/5] w-full max-w-md mx-auto overflow-hidden">
          {/* Layer A — first trio of universes in the three moodboard slots. */}
          <div className="hero-layer-a absolute inset-0">
            <div className="absolute left-[-6%] top-[4%] w-[68%] rotate-[-6deg]">
              <MiniEditorial />
            </div>
            <div className="absolute right-[-4%] top-[18%] w-[68%] rotate-[5deg] z-[2]">
              <MiniXV />
            </div>
            <div className="absolute left-[8%] bottom-[-2%] w-[68%] rotate-[-2deg] z-[3]">
              <MiniPhoto />
            </div>
          </div>
          {/* Layer B — same three slots, DIFFERENT events; the CSS keyframes
              toggle opacity so the crossfade is "la marca permanece, los
              eventos cambian". */}
          <div className="hero-layer-b absolute inset-0">
            <div className="absolute left-[-6%] top-[4%] w-[68%] rotate-[-6deg]">
              <MiniMinimal />
            </div>
            <div className="absolute right-[-4%] top-[18%] w-[68%] rotate-[5deg] z-[2]">
              <MiniEditorialBautismo />
            </div>
            <div className="absolute left-[8%] bottom-[-2%] w-[68%] rotate-[-2deg] z-[3]">
              <MiniXVCumple />
            </div>
          </div>
        </div>
      </div>

      <p className="mt-10 text-center text-[11px] uppercase tracking-[0.26em] text-[var(--muted-warm)]">
        <span className="font-semibold text-[var(--ink)]">La marca permanece</span>{" "}
        · los eventos cambian
      </p>
    </section>
  );
}
