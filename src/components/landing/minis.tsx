/**
 * Four hand-built invitation universe compositions (public-landing R5).
 * Presentational JSX — decoupled from the template registry and its
 * config types. Visual styles are scoped CSS classes under
 * `.landing .inv-*` in globals.css (see the "Mini invitations" block).
 * The moodboard's accent palette is allowed HERE; the gallery is the
 * surface that must stay monochrome.
 */
export function MiniInvitations() {
  return (
    <>
      <div className="inv inv-editorial">
        <span className="rule" />
        <span className="what">Nuestra boda</span>
        <span className="names">
          Andrés &amp;<br />Valentina
        </span>
        <span className="rule" />
        <span className="date">12 . 09 . 26</span>
      </div>

      <div className="inv inv-xv">
        <span className="top">Mis XV años</span>
        <span className="big">
          SOFÍA<br />cumple<br />15 ✦
        </span>
        <span className="date">SÁB 18 · 21 H</span>
      </div>

      <div className="inv inv-photo">
        <span className="who">30 años de Camila</span>
        <span className="meta">Terraza del Lago</span>
      </div>

      <div className="inv inv-min">
        <span className="tag">Jazz night</span>
        <span className="huge">
          VIERNES<br />21 H
        </span>
        <span className="foot">Club Central · Entrada libre</span>
      </div>
    </>
  );
}
