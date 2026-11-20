import { useMemo, useState, type MouseEvent } from 'react';
import { Alert, Button, Card, EmptyState, Input, Spinner } from '../../components';
import { locales } from '../../i18n/languages';
import { equipmentText, studentText } from '../../i18n/student';
import { useLanguage } from '../../i18n/useLanguage';
import StudentLayout from './StudentLayout';
import {
  addDays,
  campusTimezone,
  createReservationSelection,
  hourLabel,
} from './studentAvailability';
import { previewRoomAvailability, previewStudentRooms } from './studentData';
import type {
  ReservationSelection,
  RoomAvailabilityByDate,
  StudentPageProps,
  StudentRoom,
} from './studentTypes';

export type AvailabilityFeedback = 'conflict' | 'reconnecting';

type RoomDetailsProps = StudentPageProps & {
  room?: StudentRoom | null;
  availability?: RoomAvailabilityByDate;
  initialDate?: string;
  initialSelectedHour?: number;
  availabilityLoading?: boolean;
  availabilityError?: string;
  feedback?: AvailabilityFeedback;
  onBack?: () => void;
  onDateChange?: (date: string) => void;
  onReview?: (selection: ReservationSelection) => void;
};

const hours = Array.from({ length: 24 }, (_, hour) => hour);

function dateInCampusTimezone() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: campusTimezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

function fileUrl(url?: string) {
  const value = url?.trim();
  if (!value || !/^(https?:\/\/|blob:|\/(?!\/)|\.\.?\/)/i.test(value)) {
    return undefined;
  }
  return value;
}

export default function RoomDetails(properties: RoomDetailsProps = {}) {
  const {
    language: providedLanguage,
    onLanguageChange,
    onNavigate,
    loading = false,
    error,
    onRetry,
    availabilityLoading = false,
    availabilityError,
    feedback,
    onBack,
    onDateChange,
    onReview,
  } = properties;
  const preview = properties.preview ?? properties.room === undefined;
  const room = properties.room === undefined ? previewStudentRooms[0] : properties.room;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = studentText[language];
  const equipmentLabels = equipmentText[language];
  const [date, setDate] = useState(
    properties.initialDate ?? (preview ? '2026-10-26' : dateInCampusTimezone),
  );
  const [selectedHour, setSelectedHour] = useState<number | null>(
    properties.initialSelectedHour ?? null,
  );
  const [showReviewPlaceholder, setShowReviewPlaceholder] = useState(false);

  const availability =
    properties.availability ?? (room ? previewRoomAvailability[room.id] : undefined) ?? {};
  const day = availability[date] ?? { bookedHours: [] };
  const bookedHours = useMemo(() => new Set(day.bookedHours), [day.bookedHours]);
  const noAvailability = Boolean(day.noAvailability || bookedHours.size === 24);
  const dateLabel = new Intl.DateTimeFormat(locales[language], {
    timeZone: campusTimezone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${date}T12:00:00Z`));

  function changeDate(nextDate: string) {
    if (!nextDate) {
      return;
    }
    setDate(nextDate);
    setSelectedHour(null);
    setShowReviewPlaceholder(false);
    onDateChange?.(nextDate);
  }

  function back(event?: MouseEvent<HTMLAnchorElement>) {
    if (
      event &&
      (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
    ) {
      return;
    }
    if (onBack) {
      event?.preventDefault();
      onBack();
    }
  }

  function selection(): ReservationSelection | null {
    if (!room || selectedHour === null) {
      return null;
    }
    return createReservationSelection(room, date, selectedHour, bookedHours, noAvailability);
  }

  const reviewSelection = selection();
  const reviewDisabled =
    !room?.active ||
    !reviewSelection ||
    availabilityLoading ||
    Boolean(availabilityError || feedback);

  function review() {
    const value = selection();
    if (!value || reviewDisabled) {
      return;
    }
    if (onReview) {
      onReview(value);
    } else {
      setShowReviewPlaceholder(true);
    }
  }

  return (
    <StudentLayout
      activePage="rooms"
      language={language}
      onLanguageChange={setLanguage}
      onNavigate={onNavigate}
      unreadNotifications={properties.unreadNotifications}
      preview={preview}
    >
      <section className="student-room-details" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
        {loading ? (
          <Card>
            <Spinner label={text.detailsLoading} />
          </Card>
        ) : error ? (
          <Alert variant="danger" role="alert">
            <h1 className="h5">{text.detailsErrorTitle}</h1>
            <p>{error}</p>
            {onRetry && <Button onClick={onRetry}>{text.retry}</Button>}
          </Alert>
        ) : !room ? (
          <Card>
            <EmptyState
              title={text.roomNotFound}
              description={text.roomNotFoundHint}
              action={
                <Button onClick={() => onBack?.()} disabled={!onBack}>
                  {text.backToRooms}
                </Button>
              }
            />
          </Card>
        ) : (
          <>
            <a className="student-back-link" href="#rooms" onClick={back}>
              <span aria-hidden="true">←</span> {text.backToRooms}
            </a>

            <header className="student-detail-heading">
              <div>
                <p className="eyebrow">
                  {room.type === 'study' ? text.studyRoom : text.meetingRoom} · {text.campusSpaces}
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
                      <i className="bi bi-check-lg" style={{ fontSize: 16 }} aria-hidden="true" /> {equipmentLabels[item]}
                    </li>
                  ))}
                </ul>

                <Card className="student-description-card">
                  <h2>{text.aboutRoom}</h2>
                  <p>{room.description?.[language] ?? text.roomDescriptionFallback}</p>
                  {room.files && room.files.length > 0 && (
                    <div className="student-room-files">
                      <h3>{text.roomFiles}</h3>
                      {room.files.map((file) => {
                        const url = fileUrl(file.url);
                        return url ? (
                          <a key={file.id} href={url} target="_blank" rel="noopener noreferrer">
                            <i className="bi bi-file-earmark" style={{ fontSize: 17 }} aria-hidden="true" /> {file.name[language]}
                          </a>
                        ) : (
                          <div key={file.id} className="student-room-file-preview">
                            <span>
                              <i className="bi bi-file-earmark" style={{ fontSize: 17 }} aria-hidden="true" /> {file.name[language]}
                            </span>
                            <small>{text.filePreviewOnly}</small>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Card>
              </div>

              <Card className="student-availability-card">
                <div className="student-availability-heading">
                  <div>
                    <h2>{text.chooseYourHour}</h2>
                    <p>{text.exactlyOneHour}</p>
                  </div>
                  {preview && <span className="student-preview-pill">{text.preview}</span>}
                </div>

                <div className="student-date-control">
                  <Button
                    variant="link"
                    aria-label={text.previousDate}
                    onClick={() => changeDate(addDays(date, -1))}
                  >
                    <span aria-hidden="true">‹</span>
                  </Button>
                  <Input
                    id="student-reservation-date"
                    type="date"
                    label={text.date}
                    value={date}
                    onChange={(event) => changeDate(event.target.value)}
                  />
                  <strong>{dateLabel}</strong>
                  <Button
                    variant="link"
                    aria-label={text.nextDate}
                    onClick={() => changeDate(addDays(date, 1))}
                  >
                    <span aria-hidden="true">›</span>
                  </Button>
                </div>

                <div className="student-availability-labels">
                  <strong>{text.availableTimes}</strong>
                  <span>{text.hourlyTimezone}</span>
                </div>

                {feedback === 'reconnecting' && (
                  <Alert variant="info" role="status">
                    <strong>{text.reconnectingTitle}</strong>
                    <p>{text.reconnectingHint}</p>
                  </Alert>
                )}
                {feedback === 'conflict' && (
                  <Alert variant="warning" role="alert">
                    <strong>{text.conflictTitle}</strong>
                    <p>{text.conflictHint}</p>
                  </Alert>
                )}
                {availabilityLoading ? (
                  <div className="student-availability-state">
                    <Spinner label={text.availabilityLoading} />
                  </div>
                ) : availabilityError ? (
                  <Alert variant="danger" role="alert">
                    <strong>{text.availabilityErrorTitle}</strong>
                    <p>{availabilityError || text.availabilityErrorDescription}</p>
                    {onRetry && <Button onClick={onRetry}>{text.retry}</Button>}
                  </Alert>
                ) : (
                  <>
                    {noAvailability && (
                      <Alert variant="info">
                        <strong>{text.noAvailability}</strong>
                        <p>{text.noAvailabilityHint}</p>
                      </Alert>
                    )}
                    <div className="student-slot-grid" role="group" aria-label={text.availableTimes}>
                      {hours.map((hour) => {
                        const booked = noAvailability || bookedHours.has(hour);
                        const selected = selectedHour === hour && !booked;
                        const status = selected ? text.selected : booked ? text.booked : text.available;
                        return (
                          <button
                            key={hour}
                            type="button"
                            className={`student-slot ${booked ? 'is-booked' : ''} ${selected ? 'is-selected' : ''}`}
                            disabled={booked || !room.active}
                            aria-pressed={selected}
                            aria-label={`${hourLabel(hour)} · ${status}`}
                            onClick={() => {
                              setSelectedHour(hour);
                              setShowReviewPlaceholder(false);
                            }}
                          >
                            <strong>{hourLabel(hour)}</strong>
                            <span>{status}</span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}

                {reviewSelection && (
                  <div className="student-selected-period" role="status">
                    <i className="bi bi-check-lg" style={{ fontSize: 19 }} aria-hidden="true" />
                    <div>
                      <strong>
                        {text.selectedPeriod
                          .replace('{start}', hourLabel(reviewSelection.startHour))
                          .replace('{end}', hourLabel((reviewSelection.startHour + 1) % 24))}
                        {reviewSelection.startHour === 23 ? ` (${text.nextDay})` : ''}
                      </strong>
                      <span>{dateLabel} · {campusTimezone}</span>
                    </div>
                  </div>
                )}

                {showReviewPlaceholder && <Alert variant="info">{text.reviewPlaceholder}</Alert>}

                <Button className="student-review-button" disabled={reviewDisabled} onClick={review}>
                  {text.reviewReservation} <i className="bi bi-arrow-right" style={{ fontSize: 16 }} aria-hidden="true" />
                </Button>
              </Card>
            </div>
          </>
        )}
      </section>
    </StudentLayout>
  );
}
