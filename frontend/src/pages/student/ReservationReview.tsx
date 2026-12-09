import { useContext, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ApiError, needsSessionRevalidation } from '../../api/http';
import { availabilityPath, roomPath, type ApiRoom, type Availability } from '../../api/student';
import { Alert, Button, Card, EmptyState, Spinner } from '../../components';
import { useApiQuery } from '../../hooks/useApiQuery';
import { useRoomRealtime } from '../../hooks/useRoomRealtime';
import { apiErrorText } from '../../i18n/apiErrors';
import { bookingText } from '../../i18n/bookings';
import { studentText } from '../../i18n/student';
import { useLanguage } from '../../i18n/useLanguage';
import { SessionContext } from '../../Session';
import { bookingDuration, formatInterval } from './bookingHelpers';
import { clearReservationDraft, readReservationDraft, type ReservationDraft } from './reservationDraft';
import { QuotaSummary } from './RoomDetails';
import { toStudentRoom, toWeeklyAvailability } from './studentAdapters';
import { campusDate, campusTimezone, canSelectInterval } from './studentAvailability';
import StudentLayout from './StudentLayout';
import type { StudentPageProps } from './studentTypes';

type ReservationReviewProps = StudentPageProps & {
  clock: string;
  onConfirm: (draft: ReservationDraft) => Promise<string | undefined>;
};

export default function ReservationReview({ clock, onConfirm, ...props }: ReservationReviewProps) {
  const navigate = useNavigate();
  const { user, revision, refresh } = useContext(SessionContext)!;
  const { language, setLanguage } = useLanguage(props.language, props.onLanguageChange);
  const text = bookingText[language];
  const student = studentText[language];
  const [draft] = useState(() => readReservationDraft(user?.id));
  const busy = useRef(false);
  const active = useRef(false);
  const [confirming, setConfirming] = useState(false);
  const [failure, setFailure] = useState<{ error: unknown }>();
  const now = Date.parse(clock);
  const date = draft ? campusDate(draft.startsAt) : '';
  const expired = draft && Date.parse(draft.startsAt) <= now;
  const roomId = draft && !expired ? draft.roomId : '';
  const details = useApiQuery<ApiRoom>(roomId ? roomPath(roomId) : '', undefined, revision);
  const availability = useApiQuery<Availability>(roomId ? availabilityPath(roomId, date) : '', undefined, revision);
  const result = availability.data;
  const room = details.data?.id === roomId && details.data.active ? toStudentRoom(details.data) : undefined;
  useRoomRealtime(room?.id ?? '', availability.reload, refresh);
  const policy = result && result.roomId === roomId && result.date === date
    && result.timezone === campusTimezone && result.userId === draft?.userId ? toWeeklyAvailability(result, clock) : undefined;
  const slot = policy?.slots.find((interval) => interval.startsAt === draft?.startsAt);
  const eligible = room && policy && slot && canSelectInterval(slot, policy, room.type, date, now);
  const expiresAt = draft && policy ? Math.min(Date.parse(draft.startsAt), Date.parse(policy.weekEndsAt)) : 0;
  const loading = details.loading || availability.loading;
  const loadError = details.error ?? availability.error;
  const missingRoom = loadError instanceof ApiError && loadError.status === 404;

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  useEffect(() => {
    if (needsSessionRevalidation(loadError)) refresh();
  }, [loadError, refresh]);

  async function confirm() {
    if (!draft || !eligible || loading || loadError || busy.current || failure || Date.now() >= expiresAt) return;
    busy.current = true;
    setConfirming(true);
    try {
      const bookingId = await onConfirm(draft);
      if (bookingId && active.current) navigate(`/booking/success/${encodeURIComponent(bookingId)}`, { replace: true });
    } catch (error) {
      setFailure({ error });
    } finally {
      busy.current = false;
      setConfirming(false);
    }
  }

  function changeTime() {
    if (!draft || busy.current) return;
    clearReservationDraft(draft);
    navigate(`/rooms/${encodeURIComponent(draft.roomId)}`);
  }

  return (
    <StudentLayout activePage="rooms" language={language} onLanguageChange={setLanguage}
      unreadNotifications={props.unreadNotifications}>
      <section className="student-booking-review" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
        {!draft ? (
          <Card><EmptyState title={text.missingSelection} description={text.missingHint}
            action={<Link className="btn btn-primary" to="/rooms">{student.rooms}</Link>} /></Card>
        ) : loading && !eligible ? (
          <Card><Spinner label={text.loadingReview} /></Card>
        ) : loadError && !missingRoom ? (
          <Alert variant="danger" role="alert">
            <p>{apiErrorText(loadError, language)}</p>
            <Button onClick={() => { details.reload(); availability.reload(); }}>{text.retry}</Button>
            <Button variant="outline-secondary" disabled={confirming} onClick={changeTime}>{text.changeTime}</Button>
          </Alert>
        ) : !room || !policy || !slot || !eligible || missingRoom ? (
          <Card><EmptyState title={expired ? student.pastTime : text.unavailableSelection} description={text.chooseAgain}
            action={<Button onClick={changeTime} disabled={confirming}>{text.changeTime}</Button>} /></Card>
        ) : (
          <>
            <header className="student-page-header"><h1>{text.reviewTitle}</h1><p>{text.reviewSubtitle}</p></header>
            {failure && <Alert variant="danger" role="alert">{apiErrorText(failure.error, language)} {text.chooseAgain}</Alert>}
            <div className="student-review-grid">
              <Card className="student-review-summary">
                <h2>{room.name[language]}</h2>
                <p>{room.location[language]} · {room.type === 'study' ? student.studyRoom : student.meetingRoom}</p>
                <p><bdi>{formatInterval(slot, language, true)}</bdi> · {bookingDuration(slot, language)}</p>
                <p>{text.timezoneSession}</p>
                {!failure && <QuotaSummary quota={policy.quota} language={language} />}
              </Card>
              <Card className="student-review-actions">
                <h2>{text.readyToConfirm}</h2>
                <Button loading={confirming} disabled={loading || Boolean(failure)} onClick={confirm}>
                  {confirming ? text.liveConfirming : text.confirmBooking}
                </Button>
                <Button variant="outline-secondary" disabled={confirming} onClick={changeTime}>
                  {text.changeTime}
                </Button>
                <small>{text.liveFreeToCancel}</small>
              </Card>
            </div>
          </>
        )}
      </section>
    </StudentLayout>
  );
}
