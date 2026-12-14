import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { bookingsPath, getAllBookings, type ApiBooking } from '../../../api/admin/reservations';
import { disableRoom, enableRoom, roomPath, type AdminRoom } from '../../../api/admin/rooms';
import { Alert, Button, Card, EmptyState } from '../../../components';
import { disableRoomText } from '../../../language/translations/admin/disableRoom';
import { errorCode, useNow } from '../adminHelpers';
import ContentPage, { type PageProps } from '../components/ContentPage';
import When from '../components/When';
import { useAdminData } from '../useAdminData';

export default function DisableRoom({ language }: PageProps) {
  const text = disableRoomText[language];
  const navigate = useNavigate();
  const { roomId } = useParams();
  const now = useNow();

  const roomRequest = useAdminData<AdminRoom>(roomId ? roomPath(roomId) : '');
  const room = roomRequest.data;
  const bookingsRequest = useAdminData<ApiBooking[]>(
    room ? bookingsPath(new URLSearchParams({ roomId: room.id, period: 'upcoming', status: 'confirmed' })) : '',
    getAllBookings,
  );

  const [isBusy, setIsBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  if (!room) {
    return (
      <ContentPage
        language={language}
        back
        activePage="rooms"
        title={text.disableRoom}
        loading={roomRequest.isFirstLoad}
        error={roomRequest.error || '404'}
        onRetry={roomRequest.reload}
      />
    );
  }

  const affectedBookings = (bookingsRequest.data ?? []).filter(
    (booking) => booking.status === 'confirmed' && Date.parse(booking.startsAt) > now,
  );
  const actionName = room.active ? text.disableRoom : text.enableRoom;

  function goBack() {
    navigate('/admin/rooms');
  }

  async function confirm() {
    if (isBusy || !room) return;
    setIsBusy(true);
    setActionError('');
    try {
      if (room.active) await disableRoom(room.id);
      else await enableRoom(room.id);
      goBack();
    } catch (error) {
      setActionError(errorCode(error, text.actionError));
    } finally {
      setIsBusy(false);
    }
  }

  function showAffectedBookings() {
    if (affectedBookings.length === 0) return <EmptyState icon="calendar-check" title={text.noAffectedBookings} />;
    return (
      <ul className="list-unstyled p-0 m-0" role="list">
        {affectedBookings.map((booking) => (
          <li key={booking.id} className="d-flex align-items-center justify-content-between gap-3 py-3 border-top">
            <When start={booking.startsAt} end={booking.endsAt} language={language} />
            <bdi>{booking.user?.name || booking.user?.email}</bdi>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ContentPage
      language={language}
      back
      activePage="rooms"
      title={`${actionName}: ${room.name}`}
      loading={bookingsRequest.isFirstLoad}
      error={bookingsRequest.error}
      onRetry={bookingsRequest.reload}
      actionError={actionError}
    >
      <Card title={text.affectedBookings}>
        <div className="admin-form d-grid gap-4">
          {room.active && <Alert variant="warning">{text.disableHint}</Alert>}
          {showAffectedBookings()}
          <div className="admin-form-actions d-flex flex-wrap gap-3">
            <Button variant={room.active ? 'danger' : 'primary'} loading={isBusy} onClick={confirm}>
              {text.confirm} · {actionName}
            </Button>
            <Button variant="outline-secondary" disabled={isBusy} onClick={goBack}>
              {text.cancel}
            </Button>
          </div>
        </div>
      </Card>
    </ContentPage>
  );
}
