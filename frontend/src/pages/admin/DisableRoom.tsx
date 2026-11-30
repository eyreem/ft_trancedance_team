import { useNavigate, useParams } from 'react-router';
import { useState } from 'react';
import { Alert, Button, Card, EmptyState } from '../../components';
import { disableRoomText } from '../../i18n/admin/disableRoom';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import { useNow, formatDate } from './adminHelpers';
import { apiRequest, useAdminData, getAllBookings, type ApiBooking } from './adminApi';
import type { AdminRoom } from './adminData';

type DisableRoomProps = PageProps & {
  room: AdminRoom;
};

export default function DisableRoom() {
  const { roomId } = useParams();
  const { language, setLanguage } = useLanguage();
  const api = useAdminData<AdminRoom>(roomId ? `rooms/${roomId}` : '');
  const record = api.data;
  if (api.error || !record) {
    return (
      <AdminLayout
        activePage="rooms"
        language={language}
        onLanguageChange={setLanguage}
        title={disableRoomText[language].disableRoom}
        loading={api.loading && !api.data}
        error={api.loading && !api.data ? undefined : api.error || '404'}
        onRetry={api.reload}>
        {null}
      </AdminLayout>
    );
  }
  return (
    <DisableRoomContent
      key={roomId ?? 'new'}
      room={record}
      language={language}
      onLanguageChange={setLanguage}
    />
  );
}

function DisableRoomContent({
  room,
  language,
  onLanguageChange,
}: DisableRoomProps) {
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
      activePage="rooms"
      language={language}
      onLanguageChange={onLanguageChange}
      title={`${title}: ${room.name}`}
      description={text.roomsDescription}
      loading={api.loading}
      error={api.error}
      onRetry={api.reload}
      actionError={actionError}
    >
      <div style={{ maxWidth: 740 }}>
        <Card>
          {room.active && <Alert variant="warning">{text.disableHint}</Alert>}
          <h2 className="h5">{text.affectedBookings}</h2>
          {affected.length === 0 ? (
            <EmptyState title={text.noAffectedBookings} />
          ) : (
            <ul className="list-unstyled p-0">
              {affected.map((booking) => (
                <li className="py-2 border-bottom" key={booking.id}>
                  <strong title={booking.id}>{booking.id.slice(0, 8)}</strong>
                  <br />
                  <small className="text-secondary">{formatDate(booking.startsAt, language)}</small>
                </li>
              ))}
            </ul>
          )}
          <div className="d-flex flex-wrap gap-2 mt-3">
            <Button variant={room.active ? 'danger' : 'primary'} loading={busy} onClick={confirm}>
              {text.confirm} · {title}
            </Button>
            <Button variant="outline-secondary" disabled={busy} onClick={onBack}>
              {text.cancel}
            </Button>
          </div>
        </Card>
      </div>
    </AdminLayout>
  );
}
