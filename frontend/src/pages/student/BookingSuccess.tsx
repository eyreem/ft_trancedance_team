import { Alert, Button, Card, EmptyState, Spinner } from '../../components';
import { bookingText } from '../../i18n/bookings';
import { studentText } from '../../i18n/student';
import { useLanguage } from '../../i18n/useLanguage';
import StudentLayout from './StudentLayout';
import { QuotaSummary } from './RoomDetails';
import { bookingDuration, canCancelReservation, formatInterval } from './bookingHelpers';
import type { StudentPageProps, StudentReservation } from './studentTypes';

type BookingSuccessProps = StudentPageProps & {
  clock: string;
  reservation?: StudentReservation;
  onViewBookings: () => void;
};

export default function BookingSuccess({ reservation, clock, onViewBookings, ...props }: BookingSuccessProps) {
  const { language, setLanguage } = useLanguage(props.language, props.onLanguageChange);
  const text = bookingText[language];
  const student = studentText[language];

  return (
    <StudentLayout activePage="bookings" language={language} onLanguageChange={setLanguage}
      onNavigate={props.onNavigate} unreadNotifications={props.unreadNotifications}>
      <section className="student-booking-success" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
        {props.error ? (
          <Alert variant="danger" role="alert">{props.error} <Button onClick={props.onRetry}>{text.retry}</Button></Alert>
        ) : props.loading ? (
          <Card><Spinner label={text.liveLoading} /></Card>
        ) : !reservation ? (
          <Card><EmptyState title={text.receiptMissing} action={<Button onClick={onViewBookings}>{text.viewBookings}</Button>} /></Card>
        ) : (
          <Card className="student-success-card">
            <h1>{reservation.room.name[language]}</h1>
            <p><span className={`badge text-bg-${reservation.status === 'pending' ? 'warning' : reservation.status === 'rejected' ? 'danger' : reservation.status === 'cancelled' ? 'secondary' : 'success'}`}>
              {text[reservation.status]}
            </span></p>
            {reservation.status === 'pending' && <Alert variant="info">{text.pendingHint}</Alert>}
            {reservation.status === 'rejected' && <Alert variant="warning">{text.rejectedHint}</Alert>}
            <p>{reservation.room.location[language]} · {reservation.room.type === 'study' ? student.studyRoom : student.meetingRoom}</p>
            <p><bdi>{formatInterval(reservation, language, true)}</bdi> · {bookingDuration(reservation, language)}</p>
            <p>{text.timezoneSession}</p>
            {reservation.quotaAfterBooking && <QuotaSummary quota={reservation.quotaAfterBooking} language={language} />}
            <small className="text-break">{text.reference} <bdi>{reservation.reference}</bdi></small>
            {canCancelReservation(reservation, clock) && <small>{text.liveFreeToCancel}</small>}
            <Button onClick={onViewBookings}>{text.viewBookings}</Button>
          </Card>
        )}
      </section>
    </StudentLayout>
  );
}
