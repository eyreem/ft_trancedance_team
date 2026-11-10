import { useEffect, useMemo, useRef, useState } from 'react';
import Analytics from './pages/admin/Analytics';
import ApiAccess from './pages/admin/ApiAccess';
import Applications from './pages/admin/Applications';
import ImportExport from './pages/admin/ImportExport';
import Notifications from './pages/admin/Notifications';
import Overview from './pages/admin/Overview';
import Reservations from './pages/admin/Reservations';
import Rooms from './pages/admin/Rooms';
import Users from './pages/admin/Users';
import type { AdminSection } from './pages/admin/AdminLayout';
import AccountStatus, { type AccountStatusKind } from './pages/auth/AccountStatus';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import Home from './pages/public/Home';
import LegalPage from './pages/public/LegalPage';
import RoomCatalog from './pages/student/RoomCatalog';
import RoomDetails from './pages/student/RoomDetails';
import BookingSuccess from './pages/student/BookingSuccess';
import MyActivity from './pages/student/MyActivity';
import MyBookings from './pages/student/MyBookings';
import ReservationReview from './pages/student/ReservationReview';
import StudentNotifications from './pages/student/StudentNotifications';
import StudentPlaceholder from './pages/student/StudentPlaceholder';
import {
  emptyStudentActivity,
  previewClock,
  previewStudentActivity,
  previewStudentNotifications,
  previewStudentReservations,
  previewStudentRooms,
} from './pages/student/studentData';
import {
  availabilityWithReservations,
  addConfirmedReservationOnce,
  canCancelReservation,
  cancelReservationInList,
  createPreviewReservation,
  maxUpcomingReservations,
  reservationGroups,
  selectionKey,
} from './pages/student/bookingHelpers';
import {
  markAllNotificationsReadInList,
  markNotificationReadInList,
  unreadNotificationCount,
} from './pages/student/engagementHelpers';
import type {
  ReservationSelection,
  StudentActivityData,
  StudentNotification,
  StudentNotificationDestination,
  StudentReservation,
  StudentSection,
} from './pages/student/studentTypes';

type AppPage =
  | {
      area: 'student';
      section: StudentSection;
      roomId?: string;
      state?: 'loading' | 'error' | 'cancelError' | 'markError' | 'empty' | 'noUnread';
    }
  | { area: 'booking'; page: 'review' | 'success' }
  | { area: 'admin'; section: AdminSection }
  | {
      area: 'public';
      page: 'home' | 'privacy' | 'terms' | 'login' | 'register' | AccountStatusKind;
      state?: 'loading' | 'error';
    };

const adminSections = new Set<AdminSection>([
  'overview',
  'applications',
  'users',
  'rooms',
  'reservations',
  'analytics',
  'importExport',
  'apiAccess',
  'notifications',
]);

function isAdminSection(value: string): value is AdminSection {
  return adminSections.has(value as AdminSection);
}

function pageFromHash(): AppPage {
  const page = window.location.hash.slice(1);

  if (page === 'admin') {
    return { area: 'admin', section: 'reservations' };
  }

  if (page.startsWith('admin/')) {
    const section = page.slice('admin/'.length);
    return {
      area: 'admin',
      section: isAdminSection(section) ? section : 'reservations',
    };
  }

  if (page.startsWith('rooms/')) {
    const roomId = page.slice('rooms/'.length);
    try {
      return { area: 'student', section: 'rooms', roomId: decodeURIComponent(roomId) };
    } catch {
      return { area: 'student', section: 'rooms', roomId };
    }
  }

  if (page === 'booking/review' || page === 'booking/success') {
    return { area: 'booking', page: page.slice('booking/'.length) as 'review' | 'success' };
  }

  const publicPages: Record<string, AppPage> = {
    home: { area: 'public', page: 'home' },
    privacy: { area: 'public', page: 'privacy' },
    terms: { area: 'public', page: 'terms' },
    'auth/login': { area: 'public', page: 'login' },
    'auth/register': { area: 'public', page: 'register' },
    'preview/auth/login/loading': { area: 'public', page: 'login', state: 'loading' },
    'preview/auth/login/error': { area: 'public', page: 'login', state: 'error' },
    'preview/auth/register/loading': { area: 'public', page: 'register', state: 'loading' },
    'preview/auth/register/error': { area: 'public', page: 'register', state: 'error' },
    'preview/account/pending': { area: 'public', page: 'pending' },
    'preview/account/rejected': { area: 'public', page: 'rejected' },
    'preview/account/suspended': { area: 'public', page: 'suspended' },
    'preview/access-denied': { area: 'public', page: 'forbidden' },
    'preview/legal/terms': { area: 'public', page: 'terms' },
    'preview/legal/privacy': { area: 'public', page: 'privacy' },
  };
  if (publicPages[page]) {
    return publicPages[page];
  }

  if (page === 'preview/bookings/loading') {
    return { area: 'student', section: 'bookings', state: 'loading' };
  }
  if (page === 'preview/bookings/error') {
    return { area: 'student', section: 'bookings', state: 'error' };
  }
  if (page === 'preview/bookings/cancel-error') {
    return { area: 'student', section: 'bookings', state: 'cancelError' };
  }
  if (page === 'preview/notifications/loading') {
    return { area: 'student', section: 'notifications', state: 'loading' };
  }
  if (page === 'preview/notifications/error') {
    return { area: 'student', section: 'notifications', state: 'error' };
  }
  if (page === 'preview/notifications/empty') {
    return { area: 'student', section: 'notifications', state: 'empty' };
  }
  if (page === 'preview/notifications/no-unread') {
    return { area: 'student', section: 'notifications', state: 'noUnread' };
  }
  if (page === 'preview/notifications/mark-error') {
    return { area: 'student', section: 'notifications', state: 'markError' };
  }
  if (page === 'preview/activity/loading') {
    return { area: 'student', section: 'activity', state: 'loading' };
  }
  if (page === 'preview/activity/error') {
    return { area: 'student', section: 'activity', state: 'error' };
  }
  if (page === 'preview/activity/empty') {
    return { area: 'student', section: 'activity', state: 'empty' };
  }

  if (page === 'bookings' || page === 'notifications' || page === 'activity') {
    return { area: 'student', section: page };
  }

  if (page === '') {
    return { area: 'public', page: 'home' };
  }

  if (page === 'rooms') {
    return { area: 'student', section: 'rooms' };
  }

  return { area: 'public', page: 'notFound' };
}

export default function App() {
  const [page, setPage] = useState<AppPage>(pageFromHash);
  const [selection, setSelection] = useState<ReservationSelection | null>(null);
  const [reservations, setReservations] = useState<StudentReservation[]>(previewStudentReservations);
  const [lastCreated, setLastCreated] = useState<StudentReservation | null>(null);
  const [studentNotifications, setStudentNotifications] = useState<StudentNotification[]>(
    previewStudentNotifications,
  );
  const [studentActivity, setStudentActivity] = useState<StudentActivityData>(
    previewStudentActivity,
  );
  const confirmationInFlight = useRef(false);
  const reservationGroupsForDemo = useMemo(
    () => reservationGroups(reservations, previewClock),
    [reservations],
  );
  const unreadCount = unreadNotificationCount(studentNotifications);

  useEffect(() => {
    const updatePage = () => {
      const target = window.location.hash.slice(1);
      if (target && document.getElementById(target)) {
        return;
      }
      setPage(pageFromHash());
    };
    window.addEventListener('hashchange', updatePage);
    return () => window.removeEventListener('hashchange', updatePage);
  }, []);

  function navigate(hash: string) {
    if (window.location.hash === hash) {
      setPage(pageFromHash());
    } else {
      window.location.hash = hash;
    }
  }

  function navigateStudent(section: StudentSection | 'admin') {
    navigate(section === 'admin' ? '#admin' : `#${section}`);
  }

  function navigateAdmin(section: AdminSection) {
    navigate(`#admin/${section}`);
  }

  function navigateToRoom(roomId: string) {
    navigate(`#rooms/${encodeURIComponent(roomId)}`);
  }

  async function confirmPreviewBooking(value: ReservationSelection) {
    const key = selectionKey(value);
    const existing = reservations.find(
      (reservation) => reservation.sourceKey === key && reservation.status === 'confirmed',
    );
    if (existing) {
      setLastCreated(existing);
      navigate('#booking/success');
      return;
    }
    if (
      confirmationInFlight.current ||
      reservationGroupsForDemo.upcoming.length >= maxUpcomingReservations
    ) {
      throw new Error('Preview booking guard rejected the confirmation.');
    }
    confirmationInFlight.current = true;
    try {
      await new Promise((resolve) => setTimeout(resolve, 300));
      const priorAttempts = reservations.filter((reservation) => reservation.sourceKey === key).length;
      const created = createPreviewReservation(value, 1026 + priorAttempts);
      setReservations((current) => addConfirmedReservationOnce(current, created));
      setLastCreated(created);
      setStudentNotifications((current) => {
        const notificationId = `notification-${created.id}`;
        return current.some((notification) => notification.id === notificationId)
          ? current
          : [
              {
                id: notificationId,
                kind: 'bookingConfirmed',
                createdAt: previewClock,
                read: false,
                room: created.room,
                reference: created.reference,
                startsAt: created.startsAt,
                endsAt: created.endsAt,
                destination: { type: 'bookings' },
              },
              ...current,
            ];
      });
      setStudentActivity((current) => {
        const eventId = `activity-booked-${created.id}`;
        return current.recentActivity.some((event) => event.id === eventId)
          ? current
          : {
              ...current,
              recentActivity: [
                {
                  id: eventId,
                  kind: 'booked',
                  occurredAt: previewClock,
                  room: created.room,
                },
                ...current.recentActivity,
              ],
            };
      });
      navigate('#booking/success');
    } finally {
      confirmationInFlight.current = false;
    }
  }

  async function cancelPreviewBooking(reservation: StudentReservation) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    if (
      !canCancelReservation(reservation, previewClock) ||
      (page.area === 'student' && page.state === 'cancelError')
    ) {
      throw new Error('Preview cancellation failure.');
    }
    setReservations((current) => cancelReservationInList(current, reservation.id));
    setStudentNotifications((current) => [
      {
        id: `notification-cancelled-${reservation.id}`,
        kind: 'bookingCancelled',
        createdAt: previewClock,
        read: false,
        room: reservation.room,
        reference: reservation.reference,
        startsAt: reservation.startsAt,
        endsAt: reservation.endsAt,
        destination: { type: 'bookings' },
      },
      ...current.filter(
        (notification) => notification.id !== `notification-cancelled-${reservation.id}`,
      ),
    ]);
    setStudentActivity((current) => {
      const eventId = `activity-cancelled-${reservation.id}`;
      if (current.recentActivity.some((event) => event.id === eventId)) return current;
      return {
        ...current,
        pastBookings: current.pastBookings + 1,
        cancelledPastBookings: current.cancelledPastBookings + 1,
        recentActivity: [
          {
            id: eventId,
            kind: 'cancelled',
            occurredAt: previewClock,
            room: reservation.room,
          },
          ...current.recentActivity,
        ],
      };
    });
  }

  async function markNotificationRead(id: string) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    if (page.area === 'student' && page.state === 'markError') {
      throw new Error('Preview mark-read failure.');
    }
    setStudentNotifications((current) => markNotificationReadInList(current, id));
  }

  async function markAllNotificationsRead() {
    await new Promise((resolve) => setTimeout(resolve, 150));
    if (page.area === 'student' && page.state === 'markError') {
      throw new Error('Preview mark-all failure.');
    }
    setStudentNotifications(markAllNotificationsReadInList);
  }

  function openNotificationDestination(destination: StudentNotificationDestination) {
    if (destination.type === 'room') navigateToRoom(destination.roomId);
    else navigateStudent(destination.type);
  }

  if (page.area === 'booking') {
    if (page.page === 'review') {
      return (
        <ReservationReview
          selection={selection}
          upcomingCount={reservationGroupsForDemo.upcoming.length}
          onConfirm={confirmPreviewBooking}
          onChangeTime={(value) => navigateToRoom(value.room.id)}
          onReturnToRooms={() => navigateStudent('rooms')}
          onNavigate={navigateStudent}
          unreadNotifications={unreadCount}
          preview
        />
      );
    }
    return (
      <BookingSuccess
        reservation={lastCreated}
        upcomingCount={reservationGroupsForDemo.upcoming.length}
        onViewBookings={() => navigateStudent('bookings')}
        onReturnToRooms={() => navigateStudent('rooms')}
        onNavigate={navigateStudent}
        unreadNotifications={unreadCount}
        preview
      />
    );
  }

  if (page.area === 'public') {
    if (page.page === 'home') {
      return <Home />;
    }
    if (page.page === 'privacy' || page.page === 'terms') {
      return <LegalPage kind={page.page} />;
    }
    if (page.page === 'login') {
      return (
        <Login
          loading={page.state === 'loading'}
          error={page.state === 'error' ? 'Preview error: sign-in is unavailable.' : undefined}
          preview
        />
      );
    }
    if (page.page === 'register') {
      return (
        <Register
          loading={page.state === 'loading'}
          error={page.state === 'error' ? 'Preview error: account requests are unavailable.' : undefined}
          preview
        />
      );
    }
    return <AccountStatus kind={page.page} preview />;
  }

  if (page.area === 'admin') {
    const properties = { onNavigate: navigateAdmin };
    switch (page.section) {
      case 'overview':
        return <Overview {...properties} />;
      case 'applications':
        return <Applications {...properties} />;
      case 'users':
        return <Users {...properties} />;
      case 'rooms':
        return <Rooms {...properties} />;
      case 'analytics':
        return <Analytics {...properties} />;
      case 'importExport':
        return <ImportExport {...properties} />;
      case 'apiAccess':
        return <ApiAccess {...properties} />;
      case 'notifications':
        return <Notifications {...properties} />;
      case 'reservations':
        return <Reservations {...properties} />;
    }
  }

  if (page.section === 'notifications') {
    const pageNotifications =
      page.state === 'empty'
        ? []
        : page.state === 'noUnread'
          ? studentNotifications.map((notification) => ({ ...notification, read: true }))
          : studentNotifications;
    const pageUnreadCount = pageNotifications.filter((notification) => !notification.read).length;
    return (
      <StudentNotifications
        notifications={pageNotifications}
        clock={previewClock}
        loading={page.state === 'loading'}
        error={page.state === 'error' ? 'Preview error: notifications are unavailable.' : undefined}
        initialTab={page.state === 'noUnread' ? 'unread' : 'all'}
        onMarkRead={markNotificationRead}
        onMarkAllRead={markAllNotificationsRead}
        onOpen={openNotificationDestination}
        onNavigate={navigateStudent}
        unreadNotifications={pageUnreadCount}
        preview
      />
    );
  }

  if (page.section === 'activity') {
    return (
      <MyActivity
        data={page.state === 'empty' ? emptyStudentActivity : studentActivity}
        upcomingBookings={
          page.state === 'empty' ? 0 : reservationGroupsForDemo.upcoming.length
        }
        loading={page.state === 'loading'}
        error={page.state === 'error' ? 'Preview error: activity is unavailable.' : undefined}
        onNavigate={navigateStudent}
        unreadNotifications={unreadCount}
        preview
      />
    );
  }

  if (page.section === 'bookings') {
    return (
      <MyBookings
        reservations={reservations}
        clock={previewClock}
        loading={page.state === 'loading'}
        error={page.state === 'error' ? 'Preview error: reservations are unavailable.' : undefined}
        onCancel={cancelPreviewBooking}
        onViewRoom={(reservation) => navigateToRoom(reservation.room.id)}
        onNavigate={navigateStudent}
        unreadNotifications={unreadCount}
        preview
      />
    );
  }

  if (page.section !== 'rooms') {
    return (
      <StudentPlaceholder
        section={page.section}
        onNavigate={navigateStudent}
        unreadNotifications={unreadCount}
      />
    );
  }

  if (page.roomId !== undefined) {
    return (
      <RoomDetails
        key={page.roomId}
        room={previewStudentRooms.find((room) => room.id === page.roomId) ?? null}
        availability={availabilityWithReservations(page.roomId, reservations)}
        initialDate={selection?.room.id === page.roomId ? selection.date : undefined}
        initialSelectedHour={selection?.room.id === page.roomId ? selection.startHour : undefined}
        onReview={(value) => {
          setSelection(value);
          navigate('#booking/review');
        }}
        onBack={() => navigateStudent('rooms')}
        onNavigate={navigateStudent}
        unreadNotifications={unreadCount}
        preview
      />
    );
  }

  return (
    <RoomCatalog
      onNavigate={navigateStudent}
      unreadNotifications={unreadCount}
      onSelectRoom={(room) => navigateToRoom(room.id)}
    />
  );
}
