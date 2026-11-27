import { apiErrorText } from '../../i18n/apiErrors';
import { useState } from 'react';
import { Alert, Button, Card, EmptyState, Spinner } from '../../components';
import { bookingText } from '../../i18n/bookings';
import { studentText } from '../../i18n/student';
import { useLanguage } from '../../i18n/useLanguage';
import StudentLayout from './StudentLayout';
import {
  bookingHour,
  formatBookingDate,
  endsNextDay,
  maxUpcomingReservations,
} from './bookingHelpers';
import type { ReservationSelection, StudentPageProps } from './studentTypes';

type ReservationReviewProps = StudentPageProps & {
  selection?: ReservationSelection | null;
  upcomingCount?: number;
  onConfirm?: (selection: ReservationSelection) => void | Promise<void>;
  onChangeTime?: (selection: ReservationSelection) => void;
  onReturnToRooms?: () => void;
};

export default function ReservationReview(properties: ReservationReviewProps) {
  const {
    selection,
    upcomingCount = 0,
    language: providedLanguage,
    onLanguageChange,
    onNavigate,
    onConfirm,
    onChangeTime,
    onReturnToRooms,
    loading = false,
    error,
  } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = bookingText[language];
  const student = studentText[language];
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState('');
  const limitReached = upcomingCount >= maxUpcomingReservations;

  async function confirm() {
    if (!selection || confirming || loading || limitReached || !onConfirm) return;
    setConfirming(true);
    setConfirmError('');
    try {
      await onConfirm(selection);
    } catch (error) {
      setConfirmError(apiErrorText(error, language, properties.preview ? text.confirmError : undefined));
    } finally {
      setConfirming(false);
    }
  }

  return (
    <StudentLayout
      activePage="rooms"
      language={language}
      onLanguageChange={setLanguage}
      onNavigate={onNavigate}
      unreadNotifications={properties.unreadNotifications}
      preview={properties.preview}
    >
      <section className="student-booking-review" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
        {loading ? (
          <Card><Spinner label={(properties.preview ? text.confirming : text.liveConfirming)} /></Card>
        ) : error ? (
          <Alert variant="danger" role="alert">{error} {properties.onRetry && <Button onClick={properties.onRetry}>{text.retry}</Button>}</Alert>
        ) : !selection ? (
          <Card>
            <EmptyState
              title={text.missingSelection}
              description={text.missingHint}
              action={<Button onClick={onReturnToRooms} disabled={!onReturnToRooms}>{student.rooms}</Button>}
            />
          </Card>
        ) : (
          <>
            <header className="student-page-header">
              <h1>{text.reviewTitle}</h1>
              <p>{text.reviewSubtitle}</p>
            </header>
            {properties.preview && <Alert variant="info">{text.noRealBooking}</Alert>}
            {confirmError && <Alert variant="danger" role="alert">{confirmError}</Alert>}
            <div className="student-review-grid">
              <Card className="student-review-summary">
                <div className="student-review-room">
                  {selection.room.image && (
                    <img src={selection.room.image} alt="" />
                  )}
                  <div>
                    <span className="student-selection-badge">{text.selectedRoom}</span>
                    <h2>{selection.room.name[language]}</h2>
                    <p>
                      {selection.room.location[language]} · {student.people.replace('{count}', String(selection.room.capacity))}
                    </p>
                  </div>
                </div>
                <div className="student-review-time">
                  <div>
                    <span>{text.starts}</span>
                    <strong>{formatBookingDate(selection.startsAt, language, false)} · {bookingHour(selection.startsAt)}</strong>
                  </div>
                  <i className="bi bi-arrow-right" style={{ fontSize: 20 }} aria-hidden="true" />
                  <div>
                    <span>{text.ends}</span>
                    <strong>
                      {formatBookingDate(selection.endsAt, language, false)} · {bookingHour(selection.endsAt)}
                      {endsNextDay(selection) ? ` (${text.nextDay})` : ''}
                    </strong>
                  </div>
                </div>
                <Alert variant={limitReached ? 'warning' : 'info'}>
                  {limitReached
                    ? (properties.preview ? text.bookingLimit : text.liveBookingLimit)
                    : text.bookingNumber
                        .replace('{count}', String(upcomingCount + 1))
                        .replace('{limit}', String(maxUpcomingReservations))}
                </Alert>
              </Card>
              <Card className="student-review-actions">
                <h2>{text.readyToConfirm}</h2>
                {properties.preview && <p>{text.noRealBooking}</p>}
                <Button loading={confirming} disabled={limitReached || !onConfirm || confirming} onClick={() => void confirm()}>
                  <i className="bi bi-check-lg" style={{ fontSize: 17 }} aria-hidden="true" /> {confirming ? (properties.preview ? text.confirming : text.liveConfirming) : text.confirmBooking}
                </Button>
                <Button variant="outline-secondary" disabled={!onChangeTime || confirming} onClick={() => onChangeTime?.(selection)}>
                  {text.changeTime}
                </Button>
                <small>{properties.preview ? text.freeToCancel : text.liveFreeToCancel}</small>
              </Card>
            </div>
          </>
        )}
      </section>
    </StudentLayout>
  );
}
