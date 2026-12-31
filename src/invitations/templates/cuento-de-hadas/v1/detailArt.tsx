import styles from "./Invitation.module.css";

/** Original vector art: it belongs to the template, not to any client's illustration. */

type DressCode = "formal" | "semi_formal" | "smart_casual" | "unspecified";

const LONG_SKIRT = "M98 176C84 226 44 296 14 352 40 366 70 360 92 366 116 372 142 372 164 366 188 360 216 366 240 352 210 296 172 226 158 176Z";
const MIDI_SKIRT = "M98 176C86 206 62 246 44 284 62 294 80 290 98 295 118 300 140 300 158 295 176 290 194 294 212 284 194 246 170 206 158 176Z";
const FOLDS = { long: "M108 180C98 238 76 306 58 360M120 180C116 240 106 310 98 367M136 180C140 240 150 310 158 367M148 180C158 238 180 306 198 360", midi: "M108 180C100 216 88 256 78 290M120 180C118 220 112 262 108 296M136 180C138 220 144 262 148 296M148 180C156 216 168 256 178 290" };

/**
 * A gown and a suit on their forms, cut to the confirmed dress code. The gown is
 * green on purpose: no reserved colour the client can pick is ever suggested here.
 */
export function Wardrobe({ code }: { code: DressCode }) {
  if (code === "unspecified") return <svg className={styles.wardrobe} viewBox="0 40 390 170" aria-hidden="true">
    <path className={styles.goldLine} d="M195 100C195 86 214 86 214 72 214 52 184 52 184 70M195 100 78 168C66 176 70 188 84 188H306C320 188 324 176 312 168Z" />
  </svg>;
  const long = code === "formal";
  const casual = code === "smart_casual";
  return <svg className={styles.wardrobe} viewBox="0 20 390 365" aria-hidden="true">
    <defs>
      <linearGradient id="cuento-gown" x1="0" x2="1"><stop offset="0" stopColor="#14564f" /><stop offset=".28" stopColor="#3f9684" /><stop offset=".48" stopColor="#8fcdb6" /><stop offset=".62" stopColor="#3b8f7e" /><stop offset="1" stopColor="#0f4741" /></linearGradient>
      <linearGradient id="cuento-suit" x1="0" x2="1"><stop offset="0" stopColor="#15223f" /><stop offset=".45" stopColor="#3a4f7c" /><stop offset="1" stopColor="#121d37" /></linearGradient>
      <linearGradient id="cuento-form" x1="0" x2="1"><stop offset="0" stopColor="#d9c4a0" /><stop offset=".5" stopColor="#fff6e2" /><stop offset="1" stopColor="#cdb48a" /></linearGradient>
      <radialGradient id="cuento-floor"><stop offset="0" stopColor="#1c2f54" stopOpacity=".34" /><stop offset="1" stopColor="#1c2f54" stopOpacity="0" /></radialGradient>
    </defs>
    <ellipse cx="128" cy="366" rx="126" ry="15" fill="url(#cuento-floor)" /><ellipse cx="308" cy="366" rx="76" ry="13" fill="url(#cuento-floor)" />
    {/* Gown */}
    {!long && <path className={styles.goldLine} d="M128 290V352M100 364C104 354 118 352 128 352S152 354 156 364" />}
    <path d="M116 44C118 60 116 70 104 76 88 82 82 92 86 106L94 134H162L170 106C174 92 168 82 152 76 140 70 138 60 140 44Z" fill="url(#cuento-form)" />
    <ellipse cx="128" cy="43" rx="13" ry="5" fill="#b98f45" /><circle cx="128" cy="35" r="5" fill="#d6ae62" />
    <path d={long ? LONG_SKIRT : MIDI_SKIRT} fill="url(#cuento-gown)" />
    <path d={long ? FOLDS.long : FOLDS.midi} fill="none" stroke="#0b3a35" strokeOpacity=".45" strokeWidth="2.4" strokeLinecap="round" />
    <path d={long ? "M128 182C128 240 128 310 128 368" : "M128 182C128 220 128 262 128 298"} fill="none" stroke="#d8f3e6" strokeOpacity=".28" strokeWidth="5" strokeLinecap="round" />
    <path d="M86 102C98 92 116 94 128 108 140 94 158 92 170 102 168 128 160 150 158 178H98C96 150 88 128 86 102Z" fill="url(#cuento-gown)" />
    <path d="M86 102C98 92 116 94 128 108 140 94 158 92 170 102" fill="none" stroke="#f0d596" strokeWidth="2.6" />
    <path d="M112 110C114 134 114 156 112 174M144 110C142 134 142 156 144 174" fill="none" stroke="#0b3a35" strokeOpacity=".4" strokeWidth="1.6" />
    <path d="M97 170H159L160 181H96Z" fill="#e6c078" /><path d="M128 166 138 175.500 128 185 118 175.500Z" fill="#fff3d0" stroke="#a77f38" />
    <g fill="#f6e3b0">{(long ? [[46, 334], [70, 318], [92, 340], [113, 322], [143, 338], [165, 316], [186, 340], [210, 330], [84, 288], [172, 286], [108, 262], [150, 258]] : [[66, 276], [88, 268], [110, 281], [146, 270], [168, 281], [190, 272], [104, 240], [152, 238]]).map(([x, y]) => <path key={`${x}-${y}`} d={`M${x} ${y - 5}L${x + 1.4} ${y - 1.4} ${x + 5} ${y} ${x + 1.4} ${y + 1.4} ${x} ${y + 5} ${x - 1.4} ${y + 1.4} ${x - 5} ${y} ${x - 1.4} ${y - 1.4}Z`} />)}</g>
    {/* Suit */}
    <path d="M272 214 266 362H303L308 262 313 362H350L344 214Z" fill={casual ? "#8d7d66" : "url(#cuento-suit)"} /><path d="M285 240 283 358M331 240 333 358" stroke="#0a1226" strokeOpacity=".4" strokeWidth="1.6" />
    <path d="M297 46C298 58 297 64 292 70H324C319 64 318 58 319 46Z" fill="url(#cuento-form)" /><ellipse cx="308" cy="45" rx="12" ry="4.500" fill="#b98f45" /><circle cx="308" cy="37" r="5" fill="#d6ae62" />
    <path d="M288 68 308 88 328 68 340 220H276Z" fill="#fdfbf4" /><path d="M308 96V216" stroke="#c9cfdd" strokeWidth="1.4" />
    <path d="M288 68C268 76 250 82 244 98 236 128 234 180 236 226L254 228 262 150 262 240C280 246 298 244 307 240L308 176Z" fill="url(#cuento-suit)" />
    <path d="M328 68C348 76 366 82 372 98 380 128 382 180 380 226L362 228 354 150 354 240C336 246 318 244 309 240L308 176Z" fill="url(#cuento-suit)" />
    <path d="M288 68 272 92 283 101 277 110 308 176 298 116ZM328 68 344 92 333 101 339 110 308 176 318 116Z" fill="#0d1730" stroke="#5a70a0" strokeWidth=".8" />
    <path d="M288 68 308 90 299 101 284 78ZM328 68 308 90 317 101 332 78Z" fill="#fff" stroke="#c9cfdd" strokeWidth=".8" />
    {long && <path d="M308 93C300 84 291 83 288 86 286 93 287 101 290 104 296 104 303 101 308 97 313 101 320 104 326 104 329 101 330 93 328 86 325 83 316 84 308 93Z" fill="#0d1730" stroke="#5a70a0" strokeWidth=".8" />}
    {code === "semi_formal" && <path d="M302 90H314L311 101 317 156 308 170 299 156 305 101Z" fill="#3b8f7e" stroke="#14564f" />}
    <circle cx="308" cy="190" r="2.600" fill="#e6c078" /><circle cx="308" cy="208" r="2.600" fill="#e6c078" />
    <path d="M341 128 345 117 350 126 356 118 357 130Z" fill="#8fcdb6" /><path d="M339 130H359" stroke="#0a1226" strokeWidth="1.600" />
  </svg>;
}

export function Envelope({ initial }: { initial: string }) {
  return <svg className={styles.envelope} viewBox="0 0 120 84">
    <rect x="1" y="1" width="118" height="82" rx="4" fill="#fdf6e6" stroke="#cda65c" />
    <path d="M2 82 48 42M118 82 72 42" stroke="#d9c08c" /><path d="M2 3C22 24 42 42 60 52 78 42 98 24 118 3Z" fill="#fffdf6" stroke="#cda65c" />
    <path d="M60 36C66 34 70 38 74 41 78 45 76 50 77 55 74 60 71 64 65 65 59 68 54 65 49 63 45 59 43 54 44 49 47 43 53 38 60 36Z" fill="#c99a45" /><circle cx="60.500" cy="51" r="11.500" fill="#e2b865" stroke="#a8792c" />
    <text x="60.500" y="57" textAnchor="middle" className={styles.seal}>{initial}</text>
  </svg>;
}

export function GiftBox() {
  return <svg viewBox="0 0 220 210">
    <defs><linearGradient id="cuento-box" x1="0" x2="1"><stop offset="0" stopColor="#8fb6e3" /><stop offset="1" stopColor="#3f6da8" /></linearGradient></defs>
    <path d="M28 94H192V200H28Z" fill="url(#cuento-box)" /><path d="M18 70H202V98H18Z" fill="#a9c9ee" /><path d="M28 98H192V108H28Z" fill="#1b3667" opacity=".3" />
    <path d="M94 70H126V200H94Z" fill="#e6c078" /><path d="M94 70H102V200H94Z" fill="#f7e3b4" />
    <path d="M110 68C84 66 48 58 50 34 52 12 92 20 110 68ZM110 68C136 66 172 58 170 34 168 12 128 20 110 68Z" fill="#f0d08c" stroke="#a77f38" strokeWidth="1.500" /><path d="M110 68C92 58 70 48 64 38M110 68C128 58 150 48 156 38" stroke="#a77f38" fill="none" />
    <path d="M98 58H122V76H98Z" fill="#d4a753" stroke="#a77f38" />
  </svg>;
}

export function Lantern() {
  return <svg className={styles.lantern} viewBox="0 0 160 240" aria-hidden="true">
    <defs><radialGradient id="cuento-glow"><stop offset="0" stopColor="#fff2c4" stopOpacity=".95" /><stop offset=".3" stopColor="#ffd37d" stopOpacity=".5" /><stop offset="1" stopColor="#ffc85a" stopOpacity="0" /></radialGradient></defs>
    <circle cx="80" cy="150" r="80" fill="url(#cuento-glow)" />
    <path className={styles.goldLine} d="M80 0V62M80 62C68 62 68 80 80 80S92 62 80 62M50 104C54 90 66 82 80 80 94 82 106 90 110 104ZM44 104H116M54 104 48 196H112L106 104M80 104V196M42 196H118L110 210H50Z" />
    <path d="M80 136C90 150 93 158 90 168 87 177 73 177 70 168 67 158 74 152 80 136Z" fill="#fff6d8" /><path d="M75 176H85V196H75Z" fill="#f4e6c4" />
  </svg>;
}
