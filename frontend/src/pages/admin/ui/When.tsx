import type { Language } from '../../../i18n/languages';
import { dateKey, formatDay, formatTime } from '../adminHelpers';

type WhenProps = { start: string; end: string; language: Language };

export default function When({ start, end, language }: WhenProps) {
  const sameDay = dateKey(start) === dateKey(end);

  return (
    <span className="d-inline-grid">
      <time className="fw-semibold" dateTime={start}>{formatDay(start, language)}</time>
      <span className="small text-body-secondary">
        <bdi dir="ltr">{formatTime(start, language)} – {formatTime(end, language)}</bdi>
        {!sameDay && <time dateTime={end}> ({formatDay(end, language)})</time>}
      </span>
    </span>
  );
}
