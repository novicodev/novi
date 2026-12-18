/** Small procedural SVG ornaments. Pure, seeded, no assets. */
function seeded(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Baby's-breath style sprig: curved stems with tiny blossoms. */
export function Sprig({ seed = 7, className, tone = "#f4e6d0", stem = "#b9976a" }: { seed?: number; className?: string; tone?: string; stem?: string }) {
  const rand = seeded(seed);
  const stems = [
    { x0: 150, y0: 200, x1: 30, y1: 18, bend: -34 },
    { x0: 150, y0: 200, x1: 74, y1: 6, bend: -10 },
    { x0: 150, y0: 200, x1: 12, y1: 92, bend: -46 },
  ];
  const paths: string[] = [];
  const blossoms: { x: number; y: number; r: number; o: number }[] = [];
  for (const { x0, y0, x1, y1, bend } of stems) {
    const cx = (x0 + x1) / 2 + bend, cy = (y0 + y1) / 2;
    paths.push(`M${x0} ${y0}Q${cx} ${cy} ${x1} ${y1}`);
    for (let i = 0; i < 16; i++) {
      const t = 0.35 + (i / 16) * 0.65;
      const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1;
      const y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1;
      const bx = x + (rand() - 0.5) * 22, by = y + (rand() - 0.5) * 22;
      paths.push(`M${x.toFixed(1)} ${y.toFixed(1)}L${bx.toFixed(1)} ${by.toFixed(1)}`);
      blossoms.push({ x: bx, y: by, r: 1.3 + rand() * 2.3, o: 0.7 + rand() * 0.3 });
    }
  }
  return (
    <svg className={className} viewBox="0 0 160 200" fill="none" aria-hidden="true" focusable="false">
      <path d={paths.join("")} stroke={stem} strokeWidth=".7" strokeLinecap="round" opacity=".75" />
      {blossoms.map((b, i) => <circle key={i} cx={b.x} cy={b.y} r={b.r} fill={tone} opacity={b.o} />)}
      {blossoms.filter((_, i) => i % 3 === 0).map((b, i) => <circle key={`c${i}`} cx={b.x} cy={b.y} r={b.r * 0.38} fill={stem} opacity=".55" />)}
    </svg>
  );
}

/** A leafy branch for the wax seal. Uses currentColor. */
export function SprigEmblem({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M20 36V11" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" fill="none" />
      <path d="M20 31c-6-.8-9.4-4.8-9.4-9.6 5.8.7 9.4 4.2 9.4 9.6Zm0-5c6-.8 9.4-4.8 9.4-9.6-5.8.7-9.4 4.2-9.4 9.6Zm0-6c-4.6-.7-7.2-3.7-7.2-7.4 4.4.6 7.2 3.4 7.2 7.4Zm0-4.5c4.6-.7 7.2-3.7 7.2-7.4-4.4.6-7.2 3.4-7.2 7.4ZM20 8.6c-2.4-1.5-3.2-4-2.4-6.6 2.4 1.5 3.2 4 2.4 6.6Z" />
    </svg>
  );
}
