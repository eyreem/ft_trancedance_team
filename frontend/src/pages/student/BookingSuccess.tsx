import { Button, Card, EmptyState } from '../../components';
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
    upcomingCount = 0,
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
      preview
    >
      <section className="student-booking-success" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
        {!reservation ? (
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
            <p className="eyebrow">{text.successEyebrow}</p>
            <h1>{text.successTitle}</h1>
            <p>{text.referenceConfirmed.replace('{reference}', reservation.reference)}</p>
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
            <small>
              {text.upcomingSummary
                .replace('{count}', String(upcomingCount))
                .replace('{limit}', String(maxUpcomingReservations))}
            </small>
            <p className="student-preview-reset">{text.noRealBooking}</p>
          </Card>
        )}
      </section>
    </StudentLayout>
  );
}
