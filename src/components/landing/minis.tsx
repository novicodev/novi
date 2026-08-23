/**
 * Hand-built invitation universe compositions (public-landing R5).
 * Each universe is an INDIVIDUAL component so a crossfade layer can place
 * ONE mini per slot (moodboard geometry) instead of a stacked column —
 * the hero crossfade reads "la marca permanece, los eventos cambian".
 * The four universes below are the moodboard showcase; the Layer-B variants
 * mirror "mismos marcos, otros eventos" (Emma bautismo / MARTÍN 40).
 * Presentational JSX — decoupled from the template registry and its
 * config types. Visual styles are scoped CSS classes under
 * `.landing .inv-*` in globals.css (see the "Mini invitations" block).
 * The moodboard's accent palette is allowed HERE; the gallery is the
 * surface that must stay monochrome.
 */

export function MiniEditorial() {
  return (
    <div className="inv inv-editorial">
      <span className="rule" />
      <span className="what">Nuestra boda</span>
      <span className="names">
        Andrés &amp;
        <br />
        Valentina
      </span>
      <span className="rule" />
      <span className="date">12 . 09 . 26</span>
    </div>
  );
}

export function MiniXV() {
  return (
    <div className="inv inv-xv">
      <span className="top">Mis XV años</span>
      <span className="big">
        SOFÍA
        <br />
        cumple
        <br />
        15 ✦
      </span>
      <span className="date">SÁB 18 · 21 H</span>
    </div>
  );
}

export function MiniPhoto() {
  return (
    <div className="inv inv-photo">
      <span className="who">30 años de Camila</span>
      <span className="meta">Terraza del Lago</span>
    </div>
  );
}

export function MiniMinimal() {
  return (
    <div className="inv inv-min">
      <span className="tag">Jazz night</span>
      <span className="huge">
        VIERNES
        <br />
        21 H
      </span>
      <span className="foot">Club Central · Entrada libre</span>
    </div>
  );
}

/* ── Layer-B variants — same frames, other events (moodboard hero) ── */

export function MiniEditorialBautismo() {
  return (
    <div className="inv inv-editorial">
      <span className="rule" />
      <span className="what">Bautismo</span>
      <span className="names">Emma</span>
      <span className="rule" />
    </div>
  );
}

export function MiniXVCumple() {
  return (
    <div className="inv inv-xv">
      <span className="top">Cumple 40</span>
      <span className="big">
        MARTÍN
        <br />
        40 ✦
      </span>
      <span className="date">VIE 25</span>
    </div>
  );
}