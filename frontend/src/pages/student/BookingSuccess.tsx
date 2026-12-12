import { Link } from 'react-router';
import { Alert, Button, Card, EmptyState, Spinner, StatusBadge } from '../../components';
import { bookingText } from '../../i18n/bookings';
import { studentText } from '../../i18n/student';
import { useLanguage } from '../../i18n/useLanguage';
import StudentLayout from './StudentLayout';
import { bookingDuration, canCancelReservation, formatInterval } from './bookingHelpers';
import type { StudentPageProps, StudentReservation } from './studentTypes';

type BookingSuccessProps = StudentPageProps & {
  clock: string;
  reservation?: StudentReservation;
};

export default function BookingSuccess({ reservation, clock, ...props }: BookingSuccessProps) {
  const { language, setLanguage } = useLanguage(props.language, props.onLanguageChange);
  const text = bookingText[language];
  const student = studentText[language];

  return (
    <StudentLayout activePage="bookings" language={language} onLanguageChange={setLanguage}
      unreadNotifications={props.unreadNotifications}>
      <section className="student-booking-success" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
        {props.error ? (
          <Alert variant="danger" role="alert">{props.error} <Button onClick={props.onRetry}>{text.retry}</Button></Alert>
        ) : props.loading ? (
          <Card><Spinner label={text.liveLoading} /></Card>
        ) : !reservation ? (
          <Card><EmptyState title={text.receiptMissing}
            action={<Link className="btn btn-primary" to="/bookings">{text.viewBookings}</Link>} /></Card>
        ) : (
          <Card className="student-success-card">
            <h1>{reservation.room.name[language]}</h1>
            <p><StatusBadge tone={reservation.status === 'cancelled' ? 'secondary' : 'success'}>
              {text[reservation.status]}
            </StatusBadge></p>
            <p>{reservation.room.location[language]} · {reservation.room.type === 'study' ? student.studyRoom : student.meetingRoom}</p>
            <p><bdi>{formatInterval(reservation, language, true)}</bdi> · {bookingDuration(reservation, language)}</p>
            <p>{text.timezoneSession}</p>
            <small className="text-break">{text.reference} <bdi>{reservation.id}</bdi></small>
            {canCancelReservation(reservation, clock) && <small>{text.liveFreeToCancel}</small>}
            <Link className="btn btn-primary" to="/bookings">{text.viewBookings}</Link>
          </Card>
        )}
      </section>
    </StudentLayout>
  );
}
