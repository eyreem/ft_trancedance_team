import { useRef, useState } from 'react';
import { Alert, Button, Card, EmptyState } from '../../components';
import { apiErrorText } from '../../i18n/apiErrors';
import { bookingText } from '../../i18n/bookings';
import { studentText } from '../../i18n/student';
import { useLanguage } from '../../i18n/useLanguage';
import { bookingDuration, formatInterval } from './bookingHelpers';
import { QuotaSummary } from './RoomDetails';
import StudentLayout from './StudentLayout';
import type { ReservationSelection, StudentPageProps } from './studentTypes';

type ReservationReviewProps = StudentPageProps & {
  selection?: ReservationSelection;
  clock: string;
  onConfirm: (selection: ReservationSelection) => Promise<void>;
  onChangeTime: (selection: ReservationSelection) => void;
  onReturnToRooms: () => void;
};

export default function ReservationReview({ selection, clock, onConfirm, onChangeTime, onReturnToRooms, ...props }: ReservationReviewProps) {
  const { language, setLanguage } = useLanguage(props.language, props.onLanguageChange);
  const text = bookingText[language];
  const student = studentText[language];
  const busy = useRef(false);
  const [confirming, setConfirming] = useState(false);
  const [failure, setFailure] = useState<{ error: unknown }>();
  const expiresAt = selection ? Math.min(Date.parse(selection.startsAt), Date.parse(selection.weekEndsAt)) : 0;
  const stale = Date.parse(clock) >= expiresAt;

  async function confirm() {
    if (!selection || busy.current || failure || Date.now() >= expiresAt) return;
    busy.current = true;
    setConfirming(true);
    try {
      await onConfirm(selection);
    } catch (error) {
      setFailure({ error });
    } finally {
      busy.current = false;
      setConfirming(false);
    }
  }

  return (
    <StudentLayout activePage="rooms" language={language} onLanguageChange={setLanguage}
      onNavigate={props.onNavigate} unreadNotifications={props.unreadNotifications}>
      <section className="student-booking-review" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
        {!selection ? (
          <Card><EmptyState title={text.missingSelection} description={text.missingHint}
            action={<Button onClick={onReturnToRooms}>{student.rooms}</Button>} /></Card>
        ) : (
          <>
            <header className="student-page-header"><h1>{text.reviewTitle}</h1><p>{text.reviewSubtitle}</p></header>
            {failure && <Alert variant="danger" role="alert">{apiErrorText(failure.error, language)} {text.chooseAgain}</Alert>}
            {!failure && stale && <Alert variant="warning" role="alert">{student.pastTime} {text.chooseAgain}</Alert>}
            <div className="student-review-grid">
              <Card className="student-review-summary">
                <h2>{selection.room.name[language]}</h2>
                <p>{selection.room.location[language]} · {selection.room.type === 'study' ? student.studyRoom : student.meetingRoom}</p>
                <p><bdi>{formatInterval(selection, language, true)}</bdi> · {bookingDuration(selection, language)}</p>
                <p>{text.timezoneSession}</p>
                {!stale && !failure && <QuotaSummary quota={selection.quota} language={language} />}
              </Card>
              <Card className="student-review-actions">
                <h2>{text.readyToConfirm}</h2>
                <Button loading={confirming} disabled={stale || Boolean(failure)} onClick={() => void confirm()}>
                  {confirming ? text.liveConfirming : text.confirmBooking}
                </Button>
                <Button variant="outline-secondary" disabled={confirming} onClick={() => onChangeTime(selection)}>
                  {text.changeTime}
                </Button>
                {selection.cancellationGuidance === 'beforeStart' && <small>{text.liveFreeToCancel}</small>}
              </Card>
            </div>
          </>
        )}
      </section>
    </StudentLayout>
  );
}
