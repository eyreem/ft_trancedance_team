import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Alert, Button } from '../../components';
import { disableRoomText } from '../../i18n/admin/disableRoom';
import { apiRequest, useAdminData, getAllBookings, type ApiBooking } from './adminApi';
import type { AdminRoom } from './adminData';
import { useNow } from './adminHelpers';
import AdminLayout, { type PageProps } from './AdminLayout';
import EmptyState from '../../components/EmptyState';
import Card from '../../components/Card';
import When from './ui/When';

type DisableRoomProps = PageProps & {
  room: AdminRoom;
};

export default function DisableRoom({ language }: PageProps) {
  const { roomId } = useParams();
  const api = useAdminData<AdminRoom>(roomId ? `rooms/${roomId}` : '');
  const record = api.data;
  if (api.error || !record) {
    return (
      <AdminLayout
        language={language}
        back
        activePage="rooms"
        title={disableRoomText[language].disableRoom}
        loading={api.loading && !api.data}
        error={api.loading && !api.data ? undefined : api.error || '404'}
        onRetry={api.reload}
      />
    );
  }
  return <DisableRoomContent key={roomId ?? 'new'} room={record} language={language} />;
}

function DisableRoomContent({ room, language }: DisableRoomProps) {
  const navigate = useNavigate();
  const onBack = () => navigate('/admin/rooms');
  const text = disableRoomText[language];
  const api = useAdminData<ApiBooking[]>(
    `bookings?roomId=${room.id}&period=upcoming&statuses=pending,confirmed`,
    getAllBookings,
  );
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const now = useNow();
  const affected = (api.data ?? []).filter((booking) =>
    (booking.status === 'confirmed' || booking.status === 'pending') && Date.parse(booking.startsAt) > now);
  const title = room.active ? text.disableRoom : text.enableRoom;

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setActionError('');
    try {
      await apiRequest(`rooms/${room.id}`, {
        method: room.active ? 'DELETE' : 'PATCH',
        ...(room.active ? {} : { body: JSON.stringify({ active: true }) }),
      });

      onBack();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : text.actionError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminLayout
      language={language}
      back
      activePage="rooms"
      title={`${title}: ${room.name}`}
      description={text.roomsDescription}
      loading={api.loading && !api.data}
      error={api.error}
      onRetry={api.reload}
      actionError={actionError}
    >
      <Card title={text.affectedBookings} className="admin-narrow">
        <div className="admin-form">
          {room.active && <Alert variant="warning">{text.disableHint}</Alert>}
          {affected.length === 0 ? (
            <EmptyState icon="calendar-check" title={text.noAffectedBookings} />
          ) : (
            <ul className="admin-lines" role="list">
              {affected.map((booking) => (
                <li key={booking.id}>
                  <When start={booking.startsAt} end={booking.endsAt} language={language} />
                  <span className="admin-code" title={booking.id}>{booking.id.slice(0, 8)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="admin-form-actions">
            <Button variant={room.active ? 'danger' : 'primary'} loading={busy} onClick={confirm}>
              {text.confirm} · {title}
            </Button>
            <Button variant="outline-secondary" disabled={busy} onClick={onBack}>
              {text.cancel}
            </Button>
          </div>
        </div>
      </Card>
    </AdminLayout>
  );
}
