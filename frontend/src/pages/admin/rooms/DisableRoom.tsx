import { Alert, Button, Card, EmptyState } from '../../../components';
import { disableRoomText } from '../../../i18n/admin/disableRoom';
import AdminLayout, { type PageProps } from '../AdminLayout';
import When from '../ui/When';
import { useDisableRoom, type DisableRoomProps } from './useDisableRoom';
import { useRoomRecord } from './useRooms';

export default function DisableRoom({ language }: PageProps) {
  const { roomId, api, record } = useRoomRecord();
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
  const page = useDisableRoom({
    room,
    language,
  });
  const { text } = page;

  return (
    <AdminLayout
      language={language}
      back
      activePage="rooms"
      title={`${page.title}: ${room.name}`}
      description={text.roomsDescription}
      loading={page.api.loading && !page.api.data}
      error={page.api.error}
      onRetry={page.api.reload}
      actionError={page.actionError}
    >
      <Card title={text.affectedBookings} className="admin-narrow">
        <div className="admin-form">
          {room.active && <Alert variant="warning">{text.disableHint}</Alert>}
          {page.affected.length === 0 ? (
            <EmptyState icon="calendar-check" title={text.noAffectedBookings} />
          ) : (
            <ul className="admin-lines" role="list">
              {page.affected.map((booking) => (
                <li key={booking.id}>
                  <When start={booking.startsAt} end={booking.endsAt} language={language} />
                  <span className="admin-code" title={booking.id}>
                    {booking.id.slice(0, 8)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="admin-form-actions">
            <Button variant={room.active ? 'danger' : 'primary'} loading={page.busy} onClick={page.confirm}>
              {text.confirm} · {page.title}
            </Button>
            <Button variant="outline-secondary" disabled={page.busy} onClick={page.onBack}>
              {text.cancel}
            </Button>
          </div>
        </div>
      </Card>
    </AdminLayout>
  );
}
