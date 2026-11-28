import type { Slot } from '../../api/student';
import { useState, type MouseEvent } from 'react';
import { Alert, Button, Card, EmptyState, Spinner } from '../../components';
import { locales } from '../../i18n/languages';
import { equipmentText, studentText, type StudentLanguage } from '../../i18n/student';
import { useLanguage } from '../../i18n/useLanguage';
import { formatBookingDate, formatDuration, formatInterval } from './bookingHelpers';
import StudentLayout from './StudentLayout';
import { addDays, campusDate, campusMonday, campusTimezone, canSelectInterval, roomDuration } from './studentAvailability';
import type {
  BookingInterval, BookingQuota, ReservationSelection, RoomEquipment, StudentPageProps, StudentRoom, WeeklyAvailability,
} from './studentTypes';

type RoomDetailsProps = StudentPageProps & {
  room: StudentRoom | null;
  date: string;
  clock: string;
  weekly?: WeeklyAvailability;
  intervals?: Slot[];
  filesError?: string;
  onFilesRetry?: () => void;
  onAvailabilityRetry?: () => void;
  availabilityLoading?: boolean;
  availabilityError?: string;
  reconnecting?: boolean;
  onBack: () => void;
  onDateChange: (date: string) => void;
  onReview: (selection: ReservationSelection) => void;
};

function fileUrl(url?: string) {
  const value = url?.trim();
  return value?.startsWith('/campus-api/') ? value : undefined;
}

export function QuotaSummary({ quota, language }: { quota: BookingQuota; language: StudentLanguage }) {
  const text = studentText[language];
  const number = new Intl.NumberFormat(locales[language]);
  return (
    <ul className="list-unstyled mb-2">
      {(['meeting', 'study'] as const).map((type) => (
        <li key={type} className="mb-1">
          <strong>{type === 'meeting' ? text.meetingRoom : text.studyRoom}</strong>
          <div>{text.weeklyUsage.replace('{used}', number.format(quota[type].weeklyUsed))
            .replace('{limit}', number.format(quota[type].weeklyLimit))}</div>
          <div>{text.dailyRemaining.replace('{remaining}', number.format(quota[type].dailyRemaining))}</div>
        </li>
      ))}
    </ul>
  );
}

export default function RoomDetails(properties: RoomDetailsProps) {
  const {
    room, date, clock, weekly, intervals = [], onBack, onDateChange, onReview,
    loading, error, onRetry, availabilityLoading, availabilityError, reconnecting,
  } = properties;
  const { language, setLanguage } = useLanguage(properties.language, properties.onLanguageChange);
  const text = studentText[language];
  const equipmentLabels = equipmentText[language];
  const [selected, setSelected] = useState<string>();
  const now = Date.parse(clock);
  const activePolicy = weekly && Date.parse(weekly.weekStartsAt) <= now && now < Date.parse(weekly.weekEndsAt)
    ? weekly : undefined;
  const today = activePolicy?.campusToday ?? campusDate(now);
  const monday = activePolicy ? campusDate(activePolicy.weekStartsAt) : campusMonday(now);
  const sunday = addDays(monday, 6);
  const days = Array.from({ length: 7 }, (_, index) => addDays(monday, index));
  const canReview = room?.active && !availabilityLoading && !availabilityError && !reconnecting;
  const interval = activePolicy?.slots.find((slot) => slot.startsAt === selected);
  const choice = interval && room && canReview && activePolicy
    && canSelectInterval(interval, activePolicy, room.type, date, now) ? interval : undefined;
  const schedule = (activePolicy?.date === date ? activePolicy.slots : undefined) ?? (room?.type === 'meeting' ? intervals.map((interval): BookingInterval => ({
    startsAt: interval.startsAt,
    endsAt: interval.endsAt,
    localStart: interval.localStart,
    localEnd: interval.localEnd,
    eligible: false,
    reason: interval.available ? undefined : 'occupied',
  })) : []);

  function back(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onBack();
  }

  function review() {
    if (!choice || !room || !activePolicy) return;
    onReview({
      room, date, startsAt: choice.startsAt, endsAt: choice.endsAt,
      localStart: choice.localStart, localEnd: choice.localEnd,
      weekEndsAt: activePolicy.weekEndsAt, quota: activePolicy.quota,
      cancellationGuidance: activePolicy.cancellationGuidance,
    });
  }

  return (
    <StudentLayout activePage="rooms" language={language} onLanguageChange={setLanguage}
      onNavigate={properties.onNavigate} unreadNotifications={properties.unreadNotifications}>
      <section className="student-room-details" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
        {loading ? <Card><Spinner label={text.detailsLoading} /></Card> : error ? (
          <Alert variant="danger" role="alert">
            <h1 className="h5">{text.detailsErrorTitle}</h1>
            <p>{error}</p>
            <Button onClick={onRetry}>{text.retry}</Button>
          </Alert>
        ) : !room ? (
          <Card><EmptyState title={text.roomNotFound} description={text.roomNotFoundHint}
            action={<Button onClick={onBack}>{text.backToRooms}</Button>} /></Card>
        ) : (
          <>
            <a className="student-back-link" href="#rooms" onClick={back}>
              <span aria-hidden="true">←</span> {text.backToRooms}
            </a>

            <header className="student-detail-heading">
              <div>
                <p className="eyebrow">
                  {room.type === 'study' ? text.studyRoom : text.meetingRoom} · {formatDuration(roomDuration(room.type), language)}
                </p>
                <h1>{room.name[language]}</h1>
                <p>{room.location[language]}</p>
              </div>
              <span className={`badge text-bg-${room.active ? 'success' : 'secondary'}`}>
                {room.active ? text.active : text.unavailable}
              </span>
            </header>

            {!room.active && (
              <Alert variant="warning">
                <strong>{text.roomInactiveTitle}</strong>
                <p>{text.roomInactiveHint}</p>
              </Alert>
            )}

            <div className="student-detail-grid">
              <div className="student-detail-information">
                {room.image ? (
                  <img
                    className="student-detail-image"
                    src={room.image}
                    alt={text.roomImageAlt.replace('{room}', room.name[language])}
                  />
                ) : (
                  <div className="student-detail-image-fallback" aria-hidden="true">
                    <i className="bi bi-door-closed" style={{ fontSize: 44 }} aria-hidden="true" />
                  </div>
                )}

                <ul className="student-detail-features" aria-label={text.equipment}>
                  <li>{text.people.replace('{count}', String(room.capacity))}</li>
                  {room.equipment.map((item) => (
                    <li key={item}>
                      <i className="bi bi-check-lg" style={{ fontSize: 16 }} aria-hidden="true" /> {Object.hasOwn(equipmentLabels, item) ? equipmentLabels[item as RoomEquipment] : item}
                    </li>
                  ))}
                </ul>

                <Card className="student-description-card">
                  <h2>{text.aboutRoom}</h2>
                  <p>{room.description?.[language] ?? text.roomDescriptionFallback}</p>
                  {properties.filesError && (
                    <Alert variant="danger" role="alert">
                      {properties.filesError} <Button onClick={properties.onFilesRetry}>{text.retry}</Button>
                    </Alert>
                  )}
                  {room.files && room.files.length > 0 && (
                    <div className="student-room-files">
                      <h3>{text.roomFiles}</h3>
                      {room.files.map((file) => {
                        const url = fileUrl(file.url);
                        return url ? (
                          <a key={file.id} href={url} target="_blank" rel="noopener noreferrer">
                            <i className="bi bi-file-earmark" style={{ fontSize: 17 }} aria-hidden="true" /> {file.name[language]}
                          </a>
                        ) : <span key={file.id}>{file.name[language]}</span>;
                      })}
                    </div>
                  )}
                </Card>
              </div>


              <Card className="student-availability-card">
                <h2>{text.availability}</h2>
                <p><bdi>{formatBookingDate(monday, language)} – {formatBookingDate(sunday, language)}</bdi></p>
                <p>{text.hourlyTimezone}</p>
                <div className="student-week-days" role="group" aria-label={text.date}>
                  {days.map((day) => (
                    <button key={day} type="button" className={'btn btn-sm ' + (day === date ? 'btn-primary' : 'btn-outline-secondary')}
                      aria-pressed={day === date} aria-current={day === today ? 'date' : undefined}
                      aria-label={formatBookingDate(day, language)} onClick={() => { setSelected(undefined); onDateChange(day); }}>
                      {new Intl.DateTimeFormat(locales[language], {
                        timeZone: campusTimezone, weekday: 'short', day: 'numeric',
                      }).format(new Date(day + 'T12:00:00Z'))}
                    </button>
                  ))}
                </div>
                <h3 className="h6 mt-3">{formatBookingDate(date, language)}</h3>
                {availabilityLoading ? <Spinner label={text.availabilityLoading} /> : availabilityError ? (
                  <Alert variant="danger" role="alert">
                    <p>{availabilityError}</p>
                    <Button onClick={properties.onAvailabilityRetry}>{text.retry}</Button>
                  </Alert>
                ) : (
                  <>
                    {activePolicy?.date === date ? <QuotaSummary quota={activePolicy.quota} language={language} /> : (
                      <Alert variant="info">{text.weeklyPolicyUnavailable}</Alert>
                    )}
                    {reconnecting && <Alert variant="info" role="status">{text.reconnectingTitle}</Alert>}
                    {!schedule.length && (activePolicy || date < today) && <p>{text.noAvailability}</p>}
                    <div className="student-slot-grid" role="group" aria-label={text.availableTimes}>
                      {schedule.map((slot) => {
                        const eligible = Boolean(canReview && activePolicy && canSelectInterval(slot, activePolicy, room.type, date, now));
                        const repeated = schedule.some((other) => other !== slot && other.localStart.slice(0, 16) === slot.localStart.slice(0, 16));
                        const label = formatInterval(slot, language) + (repeated ? ' UTC' + slot.localStart.slice(-6) : '');
                        const reason = !room.active ? 'roomUnavailable' : Date.parse(slot.startsAt) <= now ? 'pastTime' : slot.reason;
                        const status = eligible ? (slot === choice ? text.selected : text.available)
                          : reason ? text[reason] : text.eligibilityUnavailable;
                        return (
                          <button key={slot.startsAt} type="button" disabled={!eligible} aria-pressed={slot === choice}
                            className={`student-slot ${eligible ? '' : 'is-booked'} ${slot === choice ? 'is-selected' : ''}`}
                            onClick={() => setSelected(slot.startsAt)}>
                            <strong><bdi>{label}</bdi></strong>
                            <span>{status}</span>
                            {room.type === 'study' && slot.remainingPlaces !== undefined && (
                              <small>{text.placesLeft.replace('{count}', String(slot.remainingPlaces))}</small>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
                {choice && <p className="student-selected-period" role="status">
                  {text.selected} · <bdi>{formatInterval(choice, language, true)}</bdi>
                </p>}
                <Button className="student-review-button" disabled={!choice} onClick={review}>{text.reviewReservation}</Button>
              </Card>
            </div>
          </>
        )}
      </section>
    </StudentLayout>
  );
}
