type EventDateTimeProps = {
  startsAt: string;
  timeZone: string;
  dateLabel?: string;
  timeLabel?: string;
  locale?: string;
  className?: string;
};

function formatDate(value: string, locale: string, timeZone: string) {
  return new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone }).format(new Date(value));
}

function formatTime(value: string, locale: string, timeZone: string) {
  return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", hour12: true, timeZone }).format(new Date(value));
}

/** Complete textual date/time beat; callers own hierarchy and visual treatment. */
export function EventDateTime({ startsAt, timeZone, dateLabel = "Fecha", timeLabel = "Hora", locale = "es-CO", className }: EventDateTimeProps) {
  const date = formatDate(startsAt, locale, timeZone);
  const time = formatTime(startsAt, locale, timeZone);
  return (
    <dl className={className}>
      <div><dt>{dateLabel}</dt><dd><time dateTime={startsAt}>{date}</time></dd></div>
      <div><dt>{timeLabel}</dt><dd>{time}</dd></div>
    </dl>
  );
}
