import { Alert, Button, Card, EmptyState, Spinner } from '../../components';
import { bookingText } from '../../i18n/bookings';
import { useLanguage } from '../../i18n/useLanguage';
import StudentLayout from './StudentLayout';
import {
  bookingHour,
  endsNextDay,
  formatBookingDate,
  maxUpcomingReservations,
} from './bookingHelpers';
import type { StudentPageProps, StudentReservation } from './studentTypes';

type BookingSuccessProps = StudentPageProps & {
  reservation?: StudentReservation | null;
  upcomingCount?: number;
  onViewBookings?: () => void;
  onReturnToRooms?: () => void;
};

export default function BookingSuccess(properties: BookingSuccessProps) {
  const {
    reservation,
    upcomingCount,
    language: providedLanguage,
    onLanguageChange,
    onNavigate,
    onViewBookings,
    onReturnToRooms,
  } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = bookingText[language];

  return (
    <StudentLayout
      activePage="bookings"
      language={language}
      onLanguageChange={setLanguage}
      onNavigate={onNavigate}
      unreadNotifications={properties.unreadNotifications}
      preview={properties.preview}
    >
      <section className="student-booking-success" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
        {properties.loading ? (
          <Card><Spinner label={text.liveLoading} /></Card>
        ) : properties.error ? (
          <Alert variant="danger" role="alert">{properties.error}{properties.onRetry && <Button onClick={properties.onRetry}>{text.retry}</Button>}</Alert>
        ) : !reservation ? (
          <Card>
            <EmptyState
              title={text.missingSelection}
              description={text.missingHint}
              action={<Button onClick={onReturnToRooms} disabled={!onReturnToRooms}>{text.backToRoom}</Button>}
            />
          </Card>
        ) : (
          <Card className="student-success-card">
            <div className="student-success-icon"><i className="bi bi-check-lg" style={{ fontSize: 34 }} aria-hidden="true" /></div>
            <p className="eyebrow">{properties.preview ? text.successEyebrow : text.liveSuccessEyebrow}</p>
            <h1>{properties.preview ? text.successTitle : text.liveSuccessTitle}</h1>
            <p>{(properties.preview ? text.referenceConfirmed : text.liveReferenceConfirmed).replace('{reference}', reservation.reference)}</p>
            <div className="student-success-reservation">
              {reservation.room.image && <img src={reservation.room.image} alt="" />}
              <div>
                <h2>{reservation.room.name[language]}</h2>
                <span>{formatBookingDate(reservation.startsAt, language, false)} · {bookingHour(reservation.startsAt)}</span>
                <span>
                  {formatBookingDate(reservation.endsAt, language, false)} · {bookingHour(reservation.endsAt)}
                  {endsNextDay(reservation) ? ` (${text.nextDay})` : ''}
                </span>
                <span>{reservation.timezone}</span>
              </div>
            </div>
            <Button onClick={onViewBookings} disabled={!onViewBookings}>{text.viewBookings}</Button>
            {upcomingCount !== undefined && <small>
              {(properties.preview ? text.upcomingSummary : text.liveUpcomingSummary)
                .replace('{count}', String(upcomingCount))
                .replace('{limit}', String(maxUpcomingReservations))}
            </small>}
            {properties.preview && <p className="student-preview-reset">{text.noRealBooking}</p>}
          </Card>
        )}
      </section>
    </StudentLayout>
  );
}
