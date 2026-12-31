import styles from "./Invitation.module.css";

/** A small seal of paper with a gold wreath, that turns while the song plays. The symbol in the middle is of the button. */
export const MusicArt = () => <svg className={styles.musicArt} viewBox="0 0 56 56">
  <circle cx="28" cy="28" r="27" fill="#f7f2e7" stroke="#a58546" strokeWidth="1.2" />
  <g fill="none" stroke="#a58546" strokeWidth="1.1" strokeLinecap="round">
    {Array.from({ length: 14 }, (_, i) => <path key={i} d="M28 7.500c2.600.9 4.300 2.600 4.900 5.200-2.700-.2-4.500-2-4.900-5.200Z" transform={`rotate(${(i * 360) / 14} 28 28)`} />)}
    <circle cx="28" cy="28" r="20.500" strokeWidth=".7" />
  </g>
</svg>;
