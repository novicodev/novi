import styles from "./Invitation.module.css";

const COLORS = ["#f6b13d", "#f4785a", "#ee6f9b", "#a779d6", "#6cb7dd", "#5cc0a4"];
/** Written out, so the server and the browser always print the same numbers. */
const at = (radius: number, angle: number) => `${(28 + Math.cos(angle) * radius).toFixed(2)} ${(28 + Math.sin(angle) * radius).toFixed(2)}`;

/** A small rose window that turns while the song plays. */
export const MusicArt = () => <svg className={styles.musicArt} viewBox="0 0 56 56">
  <circle cx="28" cy="28" r="28" fill="#14101b" />
  <g>{Array.from({ length: 12 }, (_, i) => {
    const from = (i * Math.PI) / 6, to = from + Math.PI / 6;
    return <path key={i} d={`M${at(15, from)}L${at(26, from)}A26 26 0 0 1 ${at(26, to)}L${at(15, to)}A15 15 0 0 0 ${at(15, from)}Z`} fill={COLORS[i % 6]} stroke="#14101b" strokeWidth="1.8" />;
  })}</g>
  <circle cx="28" cy="28" r="15" fill="#ffe7b8" stroke="#14101b" strokeWidth="2.4" />
</svg>;
