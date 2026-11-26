import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ApiError, isSessionError } from '../../api/http';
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
import { campusDate } from './studentAvailability';
import { toStudentActivity, toStudentNotification, toStudentReservation, toStudentRoom } from './studentAdapters';
import type { StudentPage } from './StudentPreview';
import { StudentSession } from './StudentSession';
import type { ReservationSelection, StudentReservation, StudentSection } from './studentTypes';

export default function StudentWorkspace({ page }: { page: StudentPage }) {
  const navigate = useNavigate();
  const location = useLocation();
  const session = useContext(StudentSession);
  const { language, setLanguage } = useLanguage();
  const [selection, setSelection] = useState<ReservationSelection>();
  const [created, setCreated] = useState<StudentReservation>();
  const [clock, setClock] = useState(() => new Date().toISOString());
  const confirming = useRef(false);
  const showActivity = page.area === 'student' && page.section === 'activity';
  const showBookings = page.area === 'student' && page.section === 'bookings';
  const successId: string | undefined = location.state?.bookingId;
  const loadReceipt = page.area === 'booking' && page.page === 'success'
    && Boolean(successId) && created?.id !== successId;
  const bookings = useApiQuery(showBookings || loadReceipt ? 'bookings' : '', listBookings);
  const upcoming = useApiQuery<Page<BookingWithRoom>>(
    (page.area === 'booking' || showActivity) ? 'bookings?status=confirmed&period=upcoming&pageSize=1' : '',
  );
  const showNotifications = page.area === 'student' && page.section === 'notifications';
  const notificationQuery = useApiQuery<{ notifications: ApiNotification[] }>('notifications');
  const notifications = (notificationQuery.data?.notifications ?? []).map(toStudentNotification);
  const unreadNotifications = notifications.filter((item) => !item.read).length;
  const refresh = session?.refresh;
  const reloadNotifications = notificationQuery.reload;

  useEffect(() => {
    function onFocus() {
      reloadNotifications();
    }
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [reloadNotifications]);

  useEffect(() => {
    if (showNotifications) reloadNotifications();
  }, [reloadNotifications, showNotifications]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date().toISOString()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if ([bookings.error, upcoming.error, notificationQuery.error].some(isSessionError)) refresh?.();
  }, [bookings.error, upcoming.error, notificationQuery.error, refresh]);

  function go(hash: string) {
    navigate('/#' + hash);
  }
  function onNavigate(section: StudentSection | 'admin') {
    if (section === 'admin') navigate('/admin');
    else go(section);
  }
  function openRoom(id: string) {
    go('rooms/' + encodeURIComponent(id));
  }
  function refreshIfSessionError(error: unknown) {
    if (isSessionError(error)) refresh?.();
  }

  async function confirm(value: ReservationSelection) {
    if (confirming.current) return;
    confirming.current = true;
    try {
      const booking = await createBooking(value.room.id, value.startsAt);
      setCreated(toStudentReservation(booking, value.room));
      upcoming.reload();
      setSelection(undefined);
      navigate('/#booking/success', { replace: true, state: { bookingId: booking.id } });
    } catch (error) {
      refreshIfSessionError(error);
      upcoming.reload();
      throw error;
    } finally {
      confirming.current = false;
    }
  }
  async function cancel(value: StudentReservation) {
    try {
      await cancelBooking(value.id);
      bookings.reload();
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
            if (isSessionError(failure)) throw failure;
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

  const shared = { language, onLanguageChange: setLanguage, onNavigate, unreadNotifications };
  if (showNotifications) {
    return <StudentNotifications {...shared} clock={clock} notifications={notifications}
      loading={notificationQuery.loading && !notificationQuery.data}
      error={notificationQuery.error && apiErrorText(notificationQuery.error, language)}
      onRetry={reloadNotifications} onMarkRead={markRead} onMarkAllRead={markAllRead} />;
  }
  if (showActivity) {
    return <LiveActivity {...shared} clock={clock} upcoming={upcoming} />;
  }
  if (page.area === 'booking') {
    const options = { ...shared, upcomingCount: upcoming.data?.total, onReturnToRooms: () => go('rooms') };
    if (page.page === 'review') {
      return <ReservationReview {...options} selection={selection}
        onConfirm={confirm} onChangeTime={(value) => openRoom(value.room.id)}
        loading={upcoming.loading && !upcoming.data} error={upcoming.error && apiErrorText(upcoming.error, language)}
        onRetry={upcoming.reload} />;
    }
    const restored = bookings.data?.find((item) => item.id === successId && item.status === 'confirmed');
    const receipt = created?.id === successId ? created : restored && toStudentReservation(restored, toStudentRoom(restored.room));
    return <BookingSuccess {...options} upcomingCount={upcoming.loading ? undefined : upcoming.data?.total} reservation={receipt} onViewBookings={() => go('bookings')}
      loading={bookings.loading} error={bookings.error && apiErrorText(bookings.error, language)} onRetry={bookings.reload} />;
  }
  if (showBookings) {
    return <MyBookings {...shared} clock={clock}
      reservations={(bookings.data ?? []).map((item) => toStudentReservation(item, toStudentRoom(item.room)))}
      onCancel={cancel} onViewRoom={(item) => openRoom(item.room.id)}
      loading={bookings.loading && !bookings.data} error={bookings.error && apiErrorText(bookings.error, language)}
      onRetry={bookings.reload} />;
  }
  if (page.section === 'rooms' && page.roomId !== undefined) {
    return <LiveRoom key={page.roomId} {...shared} id={page.roomId}
      selection={selection?.room.id === page.roomId ? selection : undefined}
      onBack={() => go('rooms')} onReview={(value) => { setSelection(value); go('booking/review'); }} />;
  }
  return <RoomCatalog {...shared} live onSelectRoom={(room) => openRoom(room.id)} />;
}

function LiveActivity({ clock, upcoming, ...props }: Pick<LiveRoomProps,
  'language' | 'onLanguageChange' | 'onNavigate' | 'unreadNotifications'> & {
    clock: string;
    upcoming: ReturnType<typeof useApiQuery<Page<BookingWithRoom>>>;
  }) {
  const [range, setRange] = useState(() => makeActivityRange());
  const activity = useApiQuery<PersonalAnalytics>('analytics/me?' + new URLSearchParams(range));
  const history = useApiQuery('bookings?' + new URLSearchParams({ from: range.from }), listBookings);
  const error = activity.error ?? history.error ?? upcoming.error;
  const refresh = useContext(StudentSession)?.refresh;

  useEffect(() => {
    if (isSessionError(error)) refresh?.();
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
  const from = new Date(to.getTime() - 30 * 86400000);
  return { from: from.toISOString(), to: to.toISOString() };
}

type LiveRoomProps = {
  id: string;
  selection?: ReservationSelection;
  onReview: (value: ReservationSelection) => void;
  onBack: () => void;
  unreadNotifications: number;
  onNavigate: (section: StudentSection | 'admin') => void;
  language: ReturnType<typeof useLanguage>['language'];
  onLanguageChange: ReturnType<typeof useLanguage>['setLanguage'];
};

function LiveRoom({ id, selection, language, ...props }: LiveRoomProps) {
  const [date, setDate] = useState(() => {
    const today = campusDate();
    return selection && selection.date >= today ? selection.date : today;
  });
  const details = useApiQuery<ApiRoom>(roomPath(id));
  const files = useApiQuery<RoomFile[]>(details.data ? roomPath(id) + '/files' : '');
  const availability = useApiQuery<Availability>(details.data ? availabilityPath(id, date) : '');
  const refresh = useContext(StudentSession)?.refresh;
  useEffect(() => {
    if ([details.error, availability.error, files.error].some(isSessionError)) refresh?.();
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
  const missing = details.error instanceof ApiError && details.error.status === 404;
  return <RoomDetails {...props} language={language}
    room={details.data ? toStudentRoom(details.data, files.data) : null}
    initialDate={date} initialSlot={selection?.startsAt}
    slots={availability.data?.slots}
    loading={details.loading && !details.data}
    error={details.error && !missing ? apiErrorText(details.error, language) : undefined}
    onRetry={details.reload}
    onDateChange={setDate} availabilityLoading={availability.loading}
    feedback={!connected && availability.data ? 'reconnecting' : undefined}
    filesError={files.error && apiErrorText(files.error, language)}
    onFilesRetry={files.reload}
    availabilityError={availability.error && apiErrorText(availability.error, language)}
    onAvailabilityRetry={availability.reload} />;
}
