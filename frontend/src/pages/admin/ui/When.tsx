import type { Language } from '../../../i18n/languages';
import { dateKey, formatDay, formatTime } from '../adminHelpers';

type WhenProps = { start: string; end: string; language: Language };

/** A booking period in campus time: the day, then the hours. */
export default function When({ start, end, language }: WhenProps) {
  const sameDay = dateKey(start) === dateKey(end);

  return (
    <span className="admin-when">
      <time dateTime={start}>{formatDay(start, language)}</time>
      <span>
        <bdi dir="ltr">{formatTime(start, language)} – {formatTime(end, language)}</bdi>
        {!sameDay && <time dateTime={end}> ({formatDay(end, language)})</time>}
      </span>
    </span>
  );
}
