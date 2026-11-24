import { useState } from 'react';
import { Alert, Button, Card, EmptyState } from '../../components';
import { disableRoomText } from '../../i18n/admin/disableRoom';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import { useNow, formatDate } from './adminHelpers';
import { apiRequest, useAdminData, getAllBookings, type ApiBooking } from './adminApi';
import type { AdminRoom, DisableRoomDecision } from './adminData';

type DisableRoomProps = PageProps & {
  room: AdminRoom;
  onBack?: () => void;
  onConfirm?: (decision: DisableRoomDecision) => void | Promise<void>;
};

export default function DisableRoom({
  room,
  onBack,
  onConfirm,
  language: providedLanguage,
  onLanguageChange,
  ...page
}: DisableRoomProps) {
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = disableRoomText[language];
  const api = useAdminData<ApiBooking[]>(
    `bookings?roomId=${room.id}&status=confirmed`,
    getAllBookings,
  );
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const now = useNow();
  const affected = (api.data ?? []).filter((booking) => Date.parse(booking.endsAt) > now);
  const title = room.active ? text.disableRoom : text.enableRoom;

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setActionError('');
    try {
      if (onConfirm) await onConfirm({ active: !room.active });
      else
        await apiRequest(`rooms/${room.id}`, {
          method: room.active ? 'DELETE' : 'PATCH',
          ...(room.active ? {} : { body: JSON.stringify({ active: true }) }),
        });
      onBack?.();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : text.actionError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminLayout
      {...page}
      activePage="rooms"
      preview={false}
      language={language}
      onLanguageChange={setLanguage}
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
                  <strong>{booking.id}</strong>
                  <br />
                  <small className="text-secondary">
                    {formatDate(booking.startsAt, language)}
                  </small>
                </li>
              ))}
            </ul>
          )}
          <div className="d-flex flex-wrap gap-2 mt-3">
            <Button
              variant={room.active ? 'danger' : 'primary'}
              loading={busy}
              onClick={confirm}
            >
              {text.confirm} · {title}
            </Button>
            <Button
              variant="outline-secondary"
              disabled={!onBack || busy}
              onClick={onBack}
            >
              {text.cancel}
            </Button>
          </div>
        </Card>
      </div>
    </AdminLayout>
  );
}
