import styles from "./Invitation.module.css";

/** A small embroidery hoop, with a ring of red stitches. */
export const MusicArt = () => <svg className={styles.musicArt} viewBox="0 0 56 56">
  <circle cx="28" cy="28" r="25" fill="#f1f4f5" stroke="#c89055" strokeWidth="5" />
  <circle cx="28" cy="28" r="26.4" fill="none" stroke="#e4b97f" strokeWidth="1.2" />
  <g><circle cx="28" cy="28" r="17.5" fill="none" stroke="#d3203b" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="5.8 3.363" /></g>
</svg>;
