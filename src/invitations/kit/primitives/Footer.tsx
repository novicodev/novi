type FooterProps = { message?: string | null; hashtag?: string | null; eventName?: string | null; className?: string; };

/** Optional closing content; all copy is supplied by the published document. */
export function Footer({ message, hashtag, eventName, className }: FooterProps) {
  if (!message?.trim() && !hashtag?.trim() && !eventName?.trim()) return null;
  return <footer className={className}>{message?.trim() ? <p>{message}</p> : null}{hashtag?.trim() ? <p>{hashtag}</p> : null}{eventName?.trim() ? <small>{eventName}</small> : null}</footer>;
}
