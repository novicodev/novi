type TextBlockProps = {
  heading?: string | null;
  paragraphs: readonly string[];
  signature?: string | null;
  className?: string;
  headingClassName?: string;
};

/** Renders authored copy without imposing a section layout or client identity. */
export function TextBlock({ heading, paragraphs, signature, className, headingClassName }: TextBlockProps) {
  const visibleParagraphs = paragraphs.filter((paragraph) => paragraph.trim());
  if (!heading?.trim() && visibleParagraphs.length === 0 && !signature?.trim()) return null;
  return (
    <section className={className}>
      {heading?.trim() ? <h2 className={headingClassName}>{heading}</h2> : null}
      {visibleParagraphs.map((paragraph, index) => <p key={`${paragraph}-${index}`}>{paragraph}</p>)}
      {signature?.trim() ? <p>{signature}</p> : null}
    </section>
  );
}
