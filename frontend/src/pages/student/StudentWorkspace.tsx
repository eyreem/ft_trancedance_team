import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { ApiError, needsSessionRevalidation } from '../../api/http';
import {
  availabilityPath, cancelBooking, createBooking, listBookings, markNotificationRead, markAllNotificationsRead, roomPath,
  type ApiNotification, type ApiRoom, type Availability, type BookingWithRoom, type Page, type PersonalAnalytics,
} from '../../api/student';
import { useRoomRealtime } from '../../hooks/useRoomRealtime';
import { useApiQuery } from '../../hooks/useApiQuery';
import { campusMidnight } from '../../campusTime';
import { apiErrorText } from '../../language/translations/apiErrors';
import { useLanguage } from '../../language/useLanguage';
import BookingSuccess from './BookingSuccess';
import MyBookings from './MyBookings';
import MyActivity from './MyActivity';
import StudentNotificationDropdown from './StudentNotificationDropdown';
import ReservationReview from './ReservationReview';
import RoomCatalog from './RoomCatalog';
import RoomDetails from './RoomDetails';
import { clearReservationDraft, saveReservationDraft, type ReservationDraft } from './reservationDraft';
import { campusDate, campusMonday } from './studentAvailability';
import { toWeeklyAvailability, toStudentActivity, toStudentReservation, toStudentRoom } from './studentAdapters';
import { SessionContext } from '../../auth/Session';
import type { StudentPage, StudentPageProps, StudentReservation } from './studentTypes';

export default function StudentWorkspace({ page }: { page: StudentPage }) {
  const navigate = useNavigate();
  const { key, state } = useLocation();
  const { roomId, bookingId } = useParams();
  const session = useContext(SessionContext);
  const { language, setLanguage } = useLanguage();
  const [clock, setClock] = useState(() => new Date().toISOString());
  const confirming = useRef(false);
  const showActivity = page === 'activity';
  const showBookings = page === 'bookings';
  const receiptId = bookingId ?? (typeof state?.bookingId === 'string' ? state.bookingId : undefined);
  const revision = session?.revision;
  const routeRevision = `${key}:${revision}`;
  const bookings = useApiQuery(showBookings ? 'bookings' : '', listBookings, routeRevision);
  const receipt = useApiQuery<BookingWithRoom>(
    page === 'success' && receiptId ? 'bookings/' + encodeURIComponent(receiptId) : '', undefined, routeRevision,
  );
  const upcoming = useApiQuery<Page<BookingWithRoom>>(
    showActivity ? 'bookings?status=confirmed&period=upcoming&pageSize=1' : '', undefined, routeRevision,
  );
  const notificationQuery = useApiQuery<{ notifications: ApiNotification[] }>(
    'notifications', undefined, `${revision ?? 0}:${session?.notificationRevision ?? 0}`,
  );
  const refresh = session?.refresh;
  const reloadNotifications = notificationQuery.reload;

  useEffect(() => {
    const update = () => setClock(new Date().toISOString());
    const timer = window.setInterval(update, 15000);
    window.addEventListener('focus', update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', update);
    };
  }, []);

  useEffect(() => {
    if ([bookings.error, receipt.error, upcoming.error, notificationQuery.error].some(needsSessionRevalidation)) refresh?.();
  }, [bookings.error, receipt.error, upcoming.error, notificationQuery.error, refresh]);

  function refreshIfSessionError(error: unknown) {
    if (needsSessionRevalidation(error)) refresh?.();
  }

  async function confirm(draft: ReservationDraft) {
    if (confirming.current) return;
    confirming.current = true;
    try {
      const booking = await createBooking(draft.roomId, draft.startsAt);
      clearReservationDraft(draft);
      reloadNotifications();
      return booking.id;
    } catch (error) {
      refreshIfSessionError(error);
      throw error;
    } finally {
      confirming.current = false;
    }
  }
  async function cancel(value: StudentReservation) {
    try {
      await cancelBooking(value.id);
      bookings.reload();
      reloadNotifications();
    } catch (error) {
      refreshIfSessionError(error);
      bookings.reload();
      throw error;
    }
  }

  async function readNotifications(id?: string) {
    try {
      if (id === undefined) await markAllNotificationsRead();
      else await markNotificationRead(id);
    } catch (error) {
      refreshIfSessionError(error);
      throw error;
    } finally {
      reloadNotifications();
    }
  }

  const shared = {
    language,
    onLanguageChange: setLanguage,
    notifications: <StudentNotificationDropdown
      language={language}
      items={notificationQuery.data?.notifications}
      loading={notificationQuery.loading}
      connected={Boolean(session?.connected)}
      error={notificationQuery.error}
      onRetry={reloadNotifications}
      onRead={readNotifications}
    />,
  };
  if (showActivity) {
    return <LiveActivity {...shared} clock={clock} upcoming={upcoming} />;
  }
  if (page === 'review') {
    return <ReservationReview key={key} {...shared} clock={clock} onConfirm={confirm} />;
  }
  if (page === 'success') {
    const restored = receipt.data;
    return <BookingSuccess {...shared} clock={clock}
      reservation={restored && toStudentReservation(restored, toStudentRoom(restored.room))}
      loading={receipt.loading} error={receipt.error && apiErrorText(receipt.error, language)} onRetry={receipt.reload} />;
  }
  if (showBookings) {
    return <MyBookings {...shared} clock={clock}
      reservations={(bookings.data ?? []).map((item) => toStudentReservation(item, toStudentRoom(item.room)))}
      onCancel={cancel}
      loading={bookings.loading} error={bookings.error && apiErrorText(bookings.error, language)}
      onRetry={bookings.reload} />;
  }
  if (roomId !== undefined) {
    return <LiveRoom key={roomId + ':' + campusMonday(clock)} {...shared} id={roomId} clock={clock}
      onReview={(selectedRoomId, startsAt) => {
        if (!session?.user) return;
        saveReservationDraft({ userId: session.user.id, roomId: selectedRoomId, startsAt });
        navigate('/booking/review');
      }} />;
  }
  return <RoomCatalog {...shared} />;
}

function LiveActivity({ clock, upcoming, ...props }: StudentHeaderProps & {
  clock: string;
  upcoming: ReturnType<typeof useApiQuery<Page<BookingWithRoom>>>;
}) {
  const monday = campusMonday(clock);
  const range = { from: campusMidnight(monday), to: campusMidnight(monday, 7) };
  const [retry, setRetry] = useState(0);
  const session = useContext(SessionContext);
  const revision = `${session?.revision}:${retry}`;
  const activity = useApiQuery<PersonalAnalytics>('analytics/me?' + new URLSearchParams(range), undefined, revision);
  const history = useApiQuery('bookings?period=activity&' + new URLSearchParams(range), listBookings, revision);
  const error = activity.error ?? history.error ?? upcoming.error;
  const refresh = session?.refresh;

  useEffect(() => {
    if (needsSessionRevalidation(error)) refresh?.();
  }, [error, refresh]);

  return <MyActivity {...props}
    data={activity.data && history.data ? toStudentActivity(activity.data, history.data, clock) : undefined}
    upcomingBookings={upcoming.data?.total}
    loading={activity.loading || history.loading || upcoming.loading}
    error={error && apiErrorText(error, props.language)}
    onRetry={() => { setRetry((value) => value + 1); upcoming.reload(); }} />;
}

type StudentHeaderProps = Pick<StudentPageProps, 'language' | 'onLanguageChange' | 'notifications'>;

type LiveRoomProps = StudentHeaderProps & {
  id: string;
  clock: string;
  onReview: (roomId: string, startsAt: string) => void;
};

function LiveRoom({ id, clock, language, ...props }: LiveRoomProps) {
  const [date, setDate] = useState(() => campusDate());
  const session = useContext(SessionContext);
  const revision = `${session?.revision}:${campusMonday(clock)}`;
  const details = useApiQuery<ApiRoom>(roomPath(id), undefined, revision);
  const availability = useApiQuery<Availability>(details.data?.active ? availabilityPath(id, date) : '', undefined, revision);
  const refresh = session?.refresh;
  useEffect(() => {
    if ([details.error, availability.error].some(needsSessionRevalidation)) refresh?.();
  }, [details.error, availability.error, refresh]);
  const reloadDetails = details.reload;
  const reloadAvailability = availability.reload;
  const reloadRoom = useCallback(() => {
    reloadDetails();
    reloadAvailability();
  }, [reloadDetails, reloadAvailability]);
  const connected = useRoomRealtime(details.data?.id ?? '', reloadRoom, refresh);
  const missing = details.error instanceof ApiError && [403, 404].includes(details.error.status);
  const readOnlyIntervals = availability.data?.roomId === id && availability.data.date === date
    && availability.data.timezone === 'Africa/Casablanca' ? availability.data.slots : [];
  return <RoomDetails {...props} language={language}
    room={!missing && details.data ? toStudentRoom(details.data) : null}
    date={date} clock={clock} intervals={readOnlyIntervals}
    weekly={availability.data?.roomId === id && availability.data.date === date
      ? toWeeklyAvailability(availability.data, clock) : undefined}
    loading={details.loading && !details.data}
    error={details.error && !missing ? apiErrorText(details.error, language) : undefined}
    onRetry={details.reload}
    onDateChange={setDate} availabilityLoading={availability.loading}
    reconnecting={!connected && Boolean(availability.data)}
    availabilityError={availability.error && apiErrorText(availability.error, language)}
    onAvailabilityRetry={availability.reload} />;
}
