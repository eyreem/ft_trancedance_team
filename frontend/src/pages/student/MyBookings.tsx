import { apiErrorText } from '../../i18n/apiErrors';
import { useMemo, useRef, useState, type MouseEvent } from 'react';
import {
  Alert,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Spinner,
} from '../../components';
import { Link } from 'react-router';
import { studentText } from '../../i18n/student';
import { bookingText } from '../../i18n/bookings';
import { useLanguage } from '../../i18n/useLanguage';
import StudentLayout from './StudentLayout';
import { bookingDuration, canCancelReservation, formatInterval, reservationGroups } from './bookingHelpers';
import type { StudentPageProps, StudentReservation } from './studentTypes';

type BookingTab = 'pending' | 'upcoming' | 'past' | 'cancelled' | 'rejected' | 'current';

type MyBookingsProps = StudentPageProps & {
  reservations: StudentReservation[];
  clock: string;
  onViewRoom?: (reservation: StudentReservation) => void;
  onCancel?: (reservation: StudentReservation) => void | Promise<void>;
};

export default function MyBookings(properties: MyBookingsProps) {
  const {
    language: providedLanguage,
    onLanguageChange,
    onNavigate,
    reservations,
    clock,
    onViewRoom,
    onCancel,
    loading = false,
    error,
    onRetry,
  } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = bookingText[language];
  const [tab, setTab] = useState<BookingTab>('upcoming');
  const [selected, setSelected] = useState<StudentReservation | null>(null);
  const busy = useRef(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [cancelled, setCancelled] = useState(false);
  const groups = useMemo(() => reservationGroups(reservations, clock), [clock, reservations]);
  const tabs: BookingTab[] = ['upcoming', 'current', 'past', 'cancelled'];
  if (groups.pending.length) tabs.push('pending');
  if (groups.rejected.length) tabs.push('rejected');
  const activeTab = tab;
  const currentSelection = reservations.find((item) => item.id === selected?.id);
  const cancellationAvailable = currentSelection && canCancelReservation(currentSelection, clock);
  const rows = groups[activeTab];

  function openCancellation(reservation: StudentReservation) {
    setCancelError('');
    setCancelled(false);
    setSelected(reservation);
  }

  async function cancelReservation() {
    if (!selected || busy.current || loading || error || !onCancel) return;
    const current = reservations.find((item) => item.id === selected.id);
    if (!current || !canCancelReservation(current, new Date().toISOString())) {
      setCancelError(text.cancellationUnavailable);
      return;
    }
    busy.current = true;
    setCancelling(true);
    setCancelError('');
    try {
      await onCancel(selected);
      setCancelled(true);
      setSelected(null);
    } catch (error) {
      setCancelError(apiErrorText(error, language));
    } finally {
      busy.current = false;
      setCancelling(false);
    }
  }

  const empty = {
    pending: [text.pendingEmpty, text.pendingHint],
    rejected: [text.rejectedEmpty, text.rejectedHint],
    upcoming: [text.upcomingEmpty, text.liveUpcomingEmptyHint],
    past: [text.pastEmpty, text.pastEmptyHint],
    cancelled: [text.cancelledEmpty, text.liveCancelledEmptyHint],
    current: [text.current, text.upcomingEmpty],
  }[activeTab];

  return (
    <StudentLayout
      activePage="bookings"
      language={language}
      onLanguageChange={setLanguage}
      onNavigate={onNavigate}
      unreadNotifications={properties.unreadNotifications}
    >
      <section className="student-bookings" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
        <header className="student-page-header">
          <h1>{text.bookingsTitle}</h1>
          <p>{text.bookingsSubtitle}</p>
        </header>
        {cancelled && <Alert variant="success" role="status">{text.cancelledNotice}</Alert>}

        <div className="student-booking-tabs bookit-tabs" role="group" aria-label={text.bookingsTitle}>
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
            <Card><Spinner label={text.liveLoading} /></Card>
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
                />
              ))}
            </div>
          )}
        </div>

        {!loading && !error && activeTab === 'upcoming' && !rows.length && (
          <Button onClick={() => onNavigate?.('rooms')}>{text.exploreRooms}</Button>
        )}

        <ConfirmDialog
          open={Boolean(selected)}
          title={text.cancelTitle}
          confirmLabel={text.cancelBooking}
          cancelLabel={text.keepReservation}
          busy={cancelling}
          confirmDisabled={!cancellationAvailable || loading || Boolean(error)}
          closeLabel={text.keepReservation}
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
              <span><bdi>{formatInterval(selected, language, true)}</bdi></span>
              {cancelError || (!cancellationAvailable && !cancelling) ? (
                <Alert variant="danger" role="alert">{cancelError || text.cancellationUnavailable}</Alert>
              ) : <>
                <p>{text.cancelConfirmation}</p>
                {currentSelection?.status === 'confirmed'
                  && Date.parse(currentSelection.startsAt) - Date.parse(clock) <= 30 * 60_000
                  && <Alert variant="warning">{text.lateCancelWarning}</Alert>}
              </>}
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
  const student = studentText[language];
  const badgeVariant = reservation.status === 'pending' ? 'warning'
    : reservation.status === 'rejected' ? 'danger' : reservation.status === 'cancelled' ? 'secondary' : 'success';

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
        <span className={`badge bookit-status text-bg-${badgeVariant}`}>{text[reservation.status]}</span>
        <h2>{reservation.room.name[language]}</h2>
        <p>{reservation.room.type === 'study' ? student.studyRoom : student.meetingRoom} · {bookingDuration(reservation, language)}</p>
        <p><bdi>{formatInterval(reservation, language, true)}</bdi></p>
        <span>{text.timezoneSession}</span>
      </div>
      <div className="student-booking-card-actions">
        {reservation.cancellationReason === 'student.cancelled_late'
          && <p className="text-warning">{text.lateCancelWarning}</p>}
        <a
          className="btn btn-outline-secondary"
          href={`#rooms/${encodeURIComponent(reservation.room.id)}`}
          onClick={viewRoom}
        >
          {text.viewRoom}
        </a>
        <Link className="btn btn-outline-secondary" to={'/#booking/success/' + encodeURIComponent(reservation.id)}>{text.viewReceipt}</Link>
        {canCancelReservation(reservation, clock) ? (
          <Button variant="soft" disabled={!onCancel} onClick={() => onCancel?.(reservation)}>{text.cancelBooking}</Button>
        ) : null}
      </div>
    </Card>
  );
}
