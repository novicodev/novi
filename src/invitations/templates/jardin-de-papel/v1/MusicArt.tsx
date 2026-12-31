import styles from "./Invitation.module.css";

const LAYERS = [{ petals: 9, length: 28, width: 7.6, color: "#e2286a" }, { petals: 8, length: 23, width: 6.4, color: "#ff6697" }] as const;

/** A flower of cut paper, with the symbol in its center. */
export const MusicArt = () => <svg className={styles.musicArt} viewBox="0 0 56 56">
  <g>{LAYERS.map(({ petals, length, width, color }, layer) => Array.from({ length: petals }, (_, i) => <g key={`${layer}-${i}`} transform={`rotate(${((i + layer / 2) * 360) / petals} 28 28)`}>
    <path d={`M28 28C${28 + width} ${28 - length * 0.4} ${28 + width} ${28 - length} 28 ${28 - length}C${28 - width} ${28 - length} ${28 - width} ${28 - length * 0.4} 28 28Z`} fill={color} stroke="#fff" strokeOpacity=".45" strokeWidth=".7" />
  </g>))}</g>
  <circle cx="28" cy="28" r="14" fill="#ffd45e" />
</svg>;
