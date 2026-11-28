import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ApiError, needsSessionRevalidation } from '../../api/http';
import {
  availabilityPath, cancelBooking, createBooking, listBookings, markNotificationRead, roomPath,
  type ApiNotification, type ApiRoom, type Availability, type BookingWithRoom, type Page, type PersonalAnalytics, type RoomFile,
} from '../../api/student';
import { useRoomRealtime } from '../../hooks/useRoomRealtime';
import { useApiQuery } from '../../hooks/useApiQuery';
import { apiErrorText } from '../../i18n/apiErrors';
import { useLanguage } from '../../i18n/useLanguage';
import BookingSuccess from './BookingSuccess';
import MyBookings from './MyBookings';
import MyActivity from './MyActivity';
import StudentNotifications from './StudentNotifications';
import ReservationReview from './ReservationReview';
import RoomCatalog from './RoomCatalog';
import RoomDetails from './RoomDetails';
import { campusDate, campusMonday } from './studentAvailability';
import { toWeeklyAvailability, toStudentActivity, toStudentNotification, toStudentReservation, toStudentRoom } from './studentAdapters';
import { StudentSession } from './StudentSession';
import type { ReservationSelection, StudentNotificationDestination, StudentPage, StudentReservation, StudentSection } from './studentTypes';

export default function StudentWorkspace({ page }: { page: StudentPage }) {
  const navigate = useNavigate();
  const location = useLocation();
  const session = useContext(StudentSession);
  const { language, setLanguage } = useLanguage();
  const [selection, setSelection] = useState<ReservationSelection>();
  const [clock, setClock] = useState(() => new Date().toISOString());
  const confirming = useRef(false);
  const alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  const showActivity = page.area === 'student' && page.section === 'activity';
  const showBookings = page.area === 'student' && page.section === 'bookings';
  const receiptId = location.state?.bookingId;
  const successId = page.area === 'booking' && page.page === 'success'
    ? page.bookingId ?? (typeof receiptId === 'string' ? receiptId : undefined) : undefined;
  const revision = session?.revision;
  const routeRevision = `${location.key}:${revision}`;
  const bookings = useApiQuery(showBookings || successId ? 'bookings' : '', listBookings, routeRevision);
  const upcoming = useApiQuery<Page<BookingWithRoom>>(
    showActivity ? 'bookings?status=confirmed&period=upcoming&pageSize=1' : '', undefined, routeRevision,
  );
  const showNotifications = page.area === 'student' && page.section === 'notifications';
  const notificationQuery = useApiQuery<{ notifications: ApiNotification[] }>(
    'notifications', undefined, showNotifications ? routeRevision : revision,
  );
  const notifications = (notificationQuery.data?.notifications ?? []).map(toStudentNotification);
  const unreadNotifications = notifications.filter((item) => !item.read).length;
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
    if ([bookings.error, upcoming.error, notificationQuery.error].some(needsSessionRevalidation)) refresh?.();
  }, [bookings.error, upcoming.error, notificationQuery.error, refresh]);

  function go(hash: string) {
    navigate('/#' + hash);
  }
  function onNavigate(section: StudentSection) {
    go(section);
  }
  function openRoom(id: string) {
    go('rooms/' + encodeURIComponent(id));
  }
  function refreshIfSessionError(error: unknown) {
    if (needsSessionRevalidation(error)) refresh?.();
  }

  async function confirm(value: ReservationSelection) {
    if (confirming.current) return;
    confirming.current = true;
    try {
      const booking = await createBooking(value.room.id, value.startsAt);
      if (!alive.current) return;
      reloadNotifications();
      setSelection(undefined);
      navigate('/#booking/success/' + encodeURIComponent(booking.id), { replace: true });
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
      setSelection(undefined);
      bookings.reload();
      reloadNotifications();
    } catch (error) {
      refreshIfSessionError(error);
      bookings.reload();
      throw error;
    }
  }

  async function markRead(id: string) {
    try {
      await markNotificationRead(id);
    } catch (error) {
      refreshIfSessionError(error);
      throw error;
    } finally {
      reloadNotifications();
    }
  }

  async function markAllRead() {
    const ids = notifications.filter((item) => !item.read).map((item) => item.id);
    let failure: unknown;
    try {
      for (let index = 0; index < ids.length; index += 6) {
        const results = await Promise.allSettled(ids.slice(index, index + 6).map(markNotificationRead));
        for (const result of results) {
          if (result.status === 'rejected') {
            failure = result.reason;
            if (needsSessionRevalidation(failure) || (failure instanceof ApiError && failure.status === 401)) throw failure;
          }
        }
      }
      if (failure) throw failure;
    } catch (error) {
      refreshIfSessionError(error);
      throw error;
    } finally {
      reloadNotifications();
    }
  }

  function openNotification(destination: StudentNotificationDestination) {
    if (!alive.current) return;
    if (destination.type === 'room') openRoom(destination.roomId);
    else if (destination.type === 'booking') go('booking/success/' + encodeURIComponent(destination.bookingId));
    else go(destination.type);
  }

  const shared = { language, onLanguageChange: setLanguage, onNavigate, unreadNotifications };
  if (showNotifications) {
    return <StudentNotifications {...shared} clock={clock} notifications={notifications}
      loading={notificationQuery.loading && !notificationQuery.data}
      error={notificationQuery.error && apiErrorText(notificationQuery.error, language)}
      onRetry={reloadNotifications} onMarkRead={markRead} onMarkAllRead={markAllRead} onOpen={openNotification} />;
  }
  if (showActivity) {
    return <LiveActivity {...shared} clock={clock} upcoming={upcoming} />;
  }
  if (page.area === 'booking') {
    if (page.page === 'review') {
      return <ReservationReview {...shared} clock={clock} selection={selection}
        onConfirm={confirm} onChangeTime={(value) => { setSelection(undefined); openRoom(value.room.id); }}
        onReturnToRooms={() => go('rooms')} />;
    }
    const restored = bookings.data?.find((item) => item.id === successId);
    return <BookingSuccess {...shared} clock={clock}
      reservation={restored && toStudentReservation(restored, toStudentRoom(restored.room))}
      onViewBookings={() => go('bookings')}
      loading={bookings.loading} error={bookings.error && apiErrorText(bookings.error, language)} onRetry={bookings.reload} />;
  }
  if (showBookings) {
    return <MyBookings {...shared} clock={clock}
      reservations={(bookings.data ?? []).map((item) => toStudentReservation(item, toStudentRoom(item.room)))}
      onCancel={cancel} onViewRoom={(item) => openRoom(item.room.id)}
      loading={bookings.loading} error={bookings.error && apiErrorText(bookings.error, language)}
      onRetry={bookings.reload} />;
  }
  if (page.section === 'rooms' && page.roomId !== undefined) {
    return <LiveRoom key={page.roomId + ':' + campusMonday(clock)} {...shared} id={page.roomId} clock={clock}
      onBack={() => go('rooms')} onReview={(value) => { setSelection(value); go('booking/review'); }} />;
  }
  return <RoomCatalog {...shared} onSelectRoom={(room) => openRoom(room.id)} />;
}

function LiveActivity({ clock, upcoming, ...props }: Pick<LiveRoomProps,
  'language' | 'onLanguageChange' | 'onNavigate' | 'unreadNotifications'> & {
    clock: string;
    upcoming: ReturnType<typeof useApiQuery<Page<BookingWithRoom>>>;
  }) {
  const [range, setRange] = useState(() => makeActivityRange());
  const session = useContext(StudentSession);
  const revision = session?.revision;
  const activity = useApiQuery<PersonalAnalytics>('analytics/me?' + new URLSearchParams(range), undefined, revision);
  const history = useApiQuery('bookings?' + new URLSearchParams(range), listBookings, revision);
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
    onRetry={() => { setRange(makeActivityRange()); upcoming.reload(); }} />;
}

function makeActivityRange() {
  const to = new Date();
  const from = new Date(to.getTime() - 28 * 86400000);
  return { from: from.toISOString(), to: to.toISOString() };
}

type LiveRoomProps = {
  id: string;
  clock: string;
  onReview: (value: ReservationSelection) => void;
  onBack: () => void;
  unreadNotifications: number;
  onNavigate: (section: StudentSection) => void;
  language: ReturnType<typeof useLanguage>['language'];
  onLanguageChange: ReturnType<typeof useLanguage>['setLanguage'];
};

function LiveRoom({ id, clock, language, ...props }: LiveRoomProps) {
  const [date, setDate] = useState(() => campusDate());
  const session = useContext(StudentSession);
  const revision = `${session?.revision}:${campusMonday(clock)}`;
  const details = useApiQuery<ApiRoom>(roomPath(id), undefined, revision);
  const files = useApiQuery<RoomFile[]>(details.data ? roomPath(id) + '/files' : '', undefined, revision);
  const availability = useApiQuery<Availability>(details.data?.active ? availabilityPath(id, date) : '', undefined, revision);
  const refresh = session?.refresh;
  useEffect(() => {
    if ([details.error, availability.error, files.error].some(needsSessionRevalidation)) refresh?.();
  }, [details.error, availability.error, files.error, refresh]);
  const reloadDetails = details.reload;
  const reloadAvailability = availability.reload;
  const reloadFiles = files.reload;
  const reloadRoom = useCallback(() => {
    reloadDetails();
    reloadAvailability();
    reloadFiles();
  }, [reloadDetails, reloadAvailability, reloadFiles]);
  const connected = useRoomRealtime(details.data?.id ?? '', reloadRoom, refresh);
  const missing = details.error instanceof ApiError && [403, 404].includes(details.error.status);
  const readOnlyIntervals = availability.data?.roomId === id && availability.data.date === date
    && availability.data.timezone === 'Africa/Casablanca' ? availability.data.slots : [];
  return <RoomDetails {...props} language={language}
    room={!missing && details.data ? toStudentRoom(details.data, files.data) : null}
    date={date} clock={clock} intervals={readOnlyIntervals}
    weekly={availability.data?.roomId === id && availability.data.date === date
      ? toWeeklyAvailability(availability.data, clock) : undefined}
    loading={details.loading && !details.data}
    error={details.error && !missing ? apiErrorText(details.error, language) : undefined}
    onRetry={details.reload}
    onDateChange={setDate} availabilityLoading={availability.loading}
    reconnecting={!connected && Boolean(availability.data)}
    filesError={files.error && apiErrorText(files.error, language)}
    onFilesRetry={files.reload}
    availabilityError={availability.error && apiErrorText(availability.error, language)}
    onAvailabilityRetry={availability.reload} />;
}
