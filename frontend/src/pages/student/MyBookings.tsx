import { apiErrorText } from '../../i18n/apiErrors';
import { useMemo, useState, type MouseEvent } from 'react';
import {
  Alert,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Spinner,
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

export type BookingTab = 'upcoming' | 'past' | 'cancelled' | 'current';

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
  const tabs: BookingTab[] = groups.current.length && !properties.preview
    ? ['upcoming', 'current', 'past', 'cancelled'] : ['upcoming', 'past', 'cancelled'];
  const activeTab = tabs.includes(tab) ? tab : 'upcoming';
  const rows = groups[activeTab];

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
    } catch (error) {
      setCancelError(apiErrorText(error, language, properties.preview ? text.cancelFailed : undefined));
    } finally {
      setCancelling(false);
    }
  }

  const empty = {
    upcoming: [text.upcomingEmpty, properties.preview ? text.upcomingEmptyHint : text.liveUpcomingEmptyHint],
    past: [text.pastEmpty, text.pastEmptyHint],
    cancelled: [text.cancelledEmpty, properties.preview ? text.cancelledEmptyHint : text.liveCancelledEmptyHint],
    current: [text.current, text.upcomingEmpty],
  }[activeTab];

  return (
    <StudentLayout
      activePage="bookings"
      language={language}
      onLanguageChange={setLanguage}
      onNavigate={onNavigate}
      unreadNotifications={properties.unreadNotifications}
      preview={properties.preview}
    >
      <section className="student-bookings" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
        <header className="student-page-header">
          <h1>{text.bookingsTitle}</h1>
          <p>{text.bookingsSubtitle}</p>
        </header>
        {properties.preview && <Alert variant="info">
          {text.noRealBooking}<br />{text.previewClock}
        </Alert>}
        {cancelled && (
          <Alert variant="success" role="status">
            <strong>{text.cancelSuccess.replace('{reference}', cancelled.reference)}</strong>{' '}
            {properties.preview ? text.cancelReleased : text.liveCancelReleased}
          </Alert>
        )}
        {cancelError && <Alert variant="danger" role="alert">{cancelError}</Alert>}

        <div className="student-booking-tabs" role="group" aria-label={text.bookingsTitle}>
          {tabs.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={activeTab === item}
              onClick={() => setTab(item)}
            >
              {text[item]} ({groups[item].length})
            </button>
          ))}
        </div>

        <div className="student-booking-panel">
          {loading ? (
            <Card><Spinner label={properties.preview ? text.loading : text.liveLoading} /></Card>
          ) : error ? (
            <Alert variant="danger" role="alert">
              <strong>{text.loadError}</strong>
              <p>{error}</p>
              {onRetry && <Button onClick={onRetry}>{text.retry}</Button>}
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
                  preview={properties.preview}
                />
              ))}
            </div>
          )}
        </div>

        {groups.upcoming.length >= maxUpcomingReservations && (
          <Alert variant="warning">{properties.preview ? text.bookingLimit : text.liveBookingLimit}</Alert>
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
              {cancelError && <Alert variant="danger" role="alert">{cancelError}</Alert>}
              <Alert variant="warning">{properties.preview ? text.cancelReleased : text.liveCancelReleased}</Alert>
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
  preview?: boolean;
}) {
  const { reservation, language, clock, onViewRoom, onCancel } = properties;
  const text = bookingText[language];
  const badgeVariant = reservation.status === 'cancelled' ? 'secondary' : 'success';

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
        <span className={`badge text-bg-${badgeVariant}`}>{text[reservation.status]}</span>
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
          href={`#${properties.preview ? 'preview/' : ''}rooms/${encodeURIComponent(reservation.room.id)}`}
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
