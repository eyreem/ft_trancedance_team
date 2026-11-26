import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import RoomCatalog from './RoomCatalog';
import RoomDetails from './RoomDetails';
import BookingSuccess from './BookingSuccess';
import MyActivity from './MyActivity';
import MyBookings from './MyBookings';
import ReservationReview from './ReservationReview';
import StudentNotifications from './StudentNotifications';
import {
  emptyStudentActivity,
  previewClock,
  previewStudentActivity,
  previewStudentNotifications,
  previewStudentReservations,
  previewStudentRooms,
} from './studentData';
import {
  availabilityWithReservations,
  addConfirmedReservationOnce,
  canCancelReservation,
  cancelReservationInList,
  createPreviewReservation,
  maxUpcomingReservations,
  reservationGroups,
  selectionKey,
} from './bookingHelpers';
import {
  markAllNotificationsReadInList,
  markNotificationReadInList,
  unreadNotificationCount,
} from './engagementHelpers';
import type {
  ReservationSelection,
  StudentActivityData,
  StudentNotification,
  StudentNotificationDestination,
  StudentReservation,
  StudentSection,
} from './studentTypes';

export type StudentPage =
  | { area: 'student'; section: StudentSection; roomId?: string;
      state?: 'loading' | 'error' | 'cancelError' | 'markError' | 'empty' | 'noUnread' }
  | { area: 'booking'; page: 'review' | 'success' };

export default function StudentPreview({ page }: { page: StudentPage }) {
  const routerNavigate = useNavigate();
  const [selection, setSelection] = useState<ReservationSelection | null>(null);
  const [reservations, setReservations] = useState<StudentReservation[]>(
    previewStudentReservations,
  );
  const [lastCreated, setLastCreated] = useState<StudentReservation | null>(null);
  const [studentNotifications, setStudentNotifications] = useState<StudentNotification[]>(
    previewStudentNotifications,
  );
  const [studentActivity, setStudentActivity] =
    useState<StudentActivityData>(previewStudentActivity);
  const confirmationInFlight = useRef(false);
  const reservationGroupsForDemo = useMemo(
    () => reservationGroups(reservations, previewClock),
    [reservations],
  );
  const unreadCount = unreadNotificationCount(studentNotifications);

  function navigate(hash: string) {
    routerNavigate('/#preview/' + hash.slice(1));
  }

  function navigateStudent(section: StudentSection | 'admin') {
    if (section === 'admin') {
      routerNavigate('/admin');
    } else {
      navigate(`#${section}`);
    }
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
      const priorAttempts = reservations.filter(
        (reservation) => reservation.sourceKey === key,
      ).length;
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
        upcomingBookings={page.state === 'empty' ? 0 : reservationGroupsForDemo.upcoming.length}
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
      preview
      onNavigate={navigateStudent}
      unreadNotifications={unreadCount}
      onSelectRoom={(room) => navigateToRoom(room.id)}
    />
  );
}
