/** Novi logotype: lowercase letters where the "n" is the brand arch. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <svg role="img" aria-label="Novi" viewBox="0 -42 332 144" fill="var(--wine)" className={className ?? "h-10 w-auto"}>
      <path d="M0 100V42a42 42 0 0 1 84 0v58H67V42a25 35 0 0 0-50 0v58Z" />
      <path fillRule="evenodd" d="M100 50a50 51.5 0 0 1 100 0 50 51.5 0 0 1-100 0Zm17 0a33 44.5 0 0 0 66 0 33 44.5 0 0 0-66 0Z" />
      <path d="M207 0h19l31.5 77L289 0h8l-41 100h-8Z" />
      <path d="M312 0h17v100h-17ZM309-16v-14.5a11.5 11.5 0 0 1 23 0V-16Z" />
    </svg>
  );
}
