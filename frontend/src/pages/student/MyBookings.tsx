import { useMemo, useState, type MouseEvent } from 'react';
import {
  Alert,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Spinner,
  StatusBadge,
} from '../../components';
import { bookingText } from '../../i18n/bookings';
import { useLanguage } from '../../i18n/useLanguage';
import StudentLayout from './StudentLayout';
import {
  bookingHour,
  canCancelReservation,
  endsNextDay,
  formatBookingDate,
  maxUpcomingReservations,
  reservationGroups,
} from './bookingHelpers';
import { previewClock, previewStudentReservations } from './studentData';
import type { StudentPageProps, StudentReservation } from './studentTypes';

export type BookingTab = 'upcoming' | 'past' | 'cancelled';

type MyBookingsProps = StudentPageProps & {
  reservations?: StudentReservation[];
  clock?: string;
  onViewRoom?: (reservation: StudentReservation) => void;
  onCancel?: (reservation: StudentReservation) => void | Promise<void>;
  initialTab?: BookingTab;
};

export default function MyBookings(properties: MyBookingsProps = {}) {
  const {
    language: providedLanguage,
    onLanguageChange,
    onNavigate,
    reservations = previewStudentReservations,
    clock = previewClock,
    onViewRoom,
    onCancel,
    loading = false,
    error,
    onRetry,
    initialTab = 'upcoming',
  } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = bookingText[language];
  const [tab, setTab] = useState<BookingTab>(initialTab);
  const [selected, setSelected] = useState<StudentReservation | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [cancelled, setCancelled] = useState<StudentReservation | null>(null);
  const groups = useMemo(() => reservationGroups(reservations, clock), [clock, reservations]);
  const tabs: BookingTab[] = ['upcoming', 'past', 'cancelled'];
  const rows = groups[tab];

  function openCancellation(reservation: StudentReservation) {
    setCancelError('');
    setSelected(reservation);
  }

  async function cancelReservation() {
    if (!selected || cancelling || !onCancel) return;
    setCancelling(true);
    setCancelError('');
    try {
      await onCancel(selected);
      setCancelled(selected);
      setSelected(null);
    } catch {
      setCancelError(text.cancelFailed);
    } finally {
      setCancelling(false);
    }
  }

  const empty = {
    upcoming: [text.upcomingEmpty, text.upcomingEmptyHint],
    past: [text.pastEmpty, text.pastEmptyHint],
    cancelled: [text.cancelledEmpty, text.cancelledEmptyHint],
  }[tab];

  return (
    <StudentLayout
      activePage="bookings"
      language={language}
      onLanguageChange={setLanguage}
      onNavigate={onNavigate}
      unreadNotifications={properties.unreadNotifications}
      preview
    >
      <section className="student-bookings" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
        <header className="student-page-header">
          <h1>{text.bookingsTitle}</h1>
          <p>{text.bookingsSubtitle}</p>
        </header>
        <Alert variant="info">
          {text.noRealBooking}<br />{text.previewClock}
        </Alert>
        {cancelled && (
          <Alert variant="success">
            <strong>{text.cancelSuccess.replace('{reference}', cancelled.reference)}</strong>{' '}
            {text.cancelReleased}
          </Alert>
        )}
        {cancelError && <Alert variant="danger">{cancelError}</Alert>}

        <div className="student-booking-tabs" role="tablist" aria-label={text.bookingsTitle}>
          {tabs.map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={tab === item}
              aria-controls="student-booking-panel"
              onClick={() => setTab(item)}
            >
              {text[item]} ({groups[item].length})
            </button>
          ))}
        </div>

        <div id="student-booking-panel" role="tabpanel" className="student-booking-panel">
          {loading ? (
            <Card><Spinner label={text.loading} /></Card>
          ) : error ? (
            <Alert variant="danger">
              <strong>{text.loadError}</strong>
              <p>{error}</p>
              {onRetry && <Button onClick={onRetry}>{text.exploreRooms}</Button>}
            </Alert>
          ) : rows.length === 0 ? (
            <Card><EmptyState title={empty[0]} description={empty[1]} /></Card>
          ) : (
            <div className="student-booking-list">
              {rows.map((reservation) => (
                <BookingCard
                  key={reservation.id}
                  reservation={reservation}
                  language={language}
                  clock={clock}
                  onViewRoom={onViewRoom}
                  onCancel={onCancel ? openCancellation : undefined}
                />
              ))}
            </div>
          )}
        </div>

        {groups.upcoming.length >= maxUpcomingReservations && (
          <Alert variant="warning">{text.bookingLimit}</Alert>
        )}
        {groups.upcoming.length === 0 && (
          <Button onClick={() => onNavigate?.('rooms')}>{text.exploreRooms}</Button>
        )}

        <ConfirmDialog
          open={Boolean(selected)}
          title={text.cancelTitle}
          confirmLabel={text.cancelBooking}
          cancelLabel={text.keepReservation}
          busy={cancelling}
          onCancel={() => {
            if (!cancelling) {
              setSelected(null);
              setCancelError('');
            }
          }}
          onConfirm={() => void cancelReservation()}
        >
          {selected && (
            <div className="student-cancel-summary">
              <strong>{selected.room.name[language]}</strong>
              <span>
                {formatBookingDate(selected.startsAt, language, false)} · {bookingHour(selected.startsAt)}–{bookingHour(selected.endsAt)}
                {endsNextDay(selected) ? ` (${text.nextDay})` : ''}
              </span>
              {cancelError && <Alert variant="danger">{cancelError}</Alert>}
              <Alert variant="warning">{text.cancelReleased}</Alert>
            </div>
          )}
        </ConfirmDialog>
      </section>
    </StudentLayout>
  );
}

function BookingCard(properties: {
  reservation: StudentReservation;
  language: keyof typeof bookingText;
  clock: string;
  onViewRoom?: (reservation: StudentReservation) => void;
  onCancel?: (reservation: StudentReservation) => void;
}) {
  const { reservation, language, clock, onViewRoom, onCancel } = properties;
  const text = bookingText[language];
  const badge = reservation.status === 'confirmed' ? 'Confirmed' : reservation.status === 'completed' ? 'Completed' : 'Cancelled';

  function viewRoom(event: MouseEvent<HTMLAnchorElement>) {
    if (
      onViewRoom &&
      event.button === 0 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey &&
      !event.altKey
    ) {
      event.preventDefault();
      onViewRoom(reservation);
    }
  }

  return (
    <Card className="student-booking-card">
      {reservation.room.image && <img src={reservation.room.image} alt="" />}
      <div className="student-booking-card-main">
        <StatusBadge variant={badge}>{text[reservation.status]}</StatusBadge>
        <h2>{reservation.room.name[language]}</h2>
        <p>
          {formatBookingDate(reservation.startsAt, language)} · {bookingHour(reservation.startsAt)}–{bookingHour(reservation.endsAt)}
          {endsNextDay(reservation) ? ` (${text.nextDay})` : ''}
        </p>
        <span>{text.timezoneSession}</span>
      </div>
      <div className="student-booking-card-actions">
        <a
          className="btn btn-outline-secondary"
          href={`#rooms/${encodeURIComponent(reservation.room.id)}`}
          onClick={viewRoom}
        >
          {text.viewRoom}
        </a>
        {canCancelReservation(reservation, clock) && (
          <Button variant="soft" disabled={!onCancel} onClick={() => onCancel?.(reservation)}>{text.cancelBooking}</Button>
        )}
      </div>
    </Card>
  );
}
