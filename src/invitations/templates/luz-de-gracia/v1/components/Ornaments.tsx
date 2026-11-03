type OrnamentProps = { className?: string };

/** Original Novi line art. Decorative only; every use is aria-hidden at the call site. */
export function ArchFrame({ className }: OrnamentProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 620 940"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        <path d="M40 900V360C40 175 160 40 310 40s270 135 270 320v540H40Z" />
        <path d="M64 876V365C64 194 172 64 310 64s246 130 246 301v511" opacity=".35" />
        <path d="M310 15v48M295 32h30" />
      </g>
      <g stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" fill="none">
        <path d="M75 882c20-32 36-71 38-119M83 865c-10-10-19-12-28-10M92 843c-10-11-18-15-25-15M100 820c-8-10-12-20-12-30" />
        <path d="M84 866c13-3 22-8 28-18M95 838c12-5 19-11 23-21M105 807c8-7 12-16 13-25" />
        <path d="M522 886c-18-28-31-53-35-91M514 871c11-3 19-9 24-17M504 852c-9-4-15-11-18-21M496 831c7-4 12-11 14-19" opacity=".8" />
      </g>
      <g fill="var(--luz-sage, #A6AA94)" opacity=".8">
        <path d="M58 875c-17-8-25-19-24-33 16 5 25 17 24 33ZM70 853c-18-6-26-17-27-31 17 3 26 15 27 31Z" />
        <path d="M59 871c10-17 21-24 35-22-8 16-20 24-35 22ZM71 846c7-16 17-24 31-24-5 16-16 24-31 24Z" />
        <path d="M549 877c16-7 24-17 25-30-15 4-24 15-25 30ZM539 859c-9-15-19-21-31-20 7 15 17 22 31 20Z" />
      </g>
    </svg>
  );
}

export function WheatSprig({ className }: OrnamentProps) {
  const grain = (x: number, y: number, rotation: number) => (
    <ellipse
      key={`${x}-${y}-${rotation}`}
      cx={x}
      cy={y}
      rx="2.6"
      ry="6.4"
      transform={`rotate(${rotation} ${x} ${y})`}
    />
  );
  return (
    <svg
      className={className}
      viewBox="0 0 180 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <g stroke="currentColor" strokeWidth="1" strokeLinecap="round">
        <path d="M12 20h156" opacity=".55" />
        <path d="M90 20c-6-12-15-17-28-18M90 20c6-12 15-17 28-18M90 20c-4 8-11 12-20 13M90 20c4 8 11 12 20 13" />
        <path d="M14 20l-5-4M14 20l-5 4M166 20l5-4M166 20l5 4" opacity=".7" />
      </g>
      <g fill="currentColor" opacity=".85">
        {grain(78, 12, -58)}
        {grain(68, 10, -62)}
        {grain(59, 15, -50)}
        {grain(102, 12, 58)}
        {grain(112, 10, 62)}
        {grain(121, 15, 50)}
        {grain(83, 28, -24)}
        {grain(76, 33, -18)}
        {grain(97, 28, 24)}
        {grain(104, 33, 18)}
      </g>
    </svg>
  );
}

export function CrossMark({ className }: OrnamentProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 40 60"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <g stroke="currentColor" strokeWidth="1.1" strokeLinecap="round">
        <path d="M20 4v52M9 18h22" />
        <path d="M14 24l6-6 6 6M14 12l6 6 6-6" opacity=".45" />
      </g>
      <circle cx="20" cy="4" r="1.8" fill="currentColor" />
    </svg>
  );
}
