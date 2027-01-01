import styles from "./Invitation.module.css";

/** A small plaster rosette, that turns while the song plays. The symbol in the middle is of the button. */
export const MusicArt = () => <svg className={styles.musicArt} viewBox="0 0 56 56">
  <circle cx="28" cy="28" r="27" fill="#efe5d4" stroke="#b7905a" strokeWidth="1.2" />
  <g fill="none" stroke="#b7905a" strokeWidth="1.1" strokeLinejoin="round">
    {Array.from({ length: 10 }, (_, i) => <path key={i} d="M28 4.500c3.600 1.400 5.200 3.800 4.400 7.300h-8.800c-.8-3.500.8-5.900 4.400-7.300Z" transform={`rotate(${i * 36} 28 28)`} />)}
    <circle cx="28" cy="28" r="15.500" strokeWidth=".8" />
  </g>
</svg>;
