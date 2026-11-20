import { useState } from 'react';
import { Alert, Button, Card, EmptyState, Textarea } from '../../components';
import { disableRoomText } from '../../i18n/admin/disableRoom';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import { useNow, formatDate } from './adminHelpers';
import type { AdminRoom, DisableRoomDecision, Reservation } from './adminData';

export type { DisableRoomDecision } from './adminData';
import { previewRooms, previewReservations } from './adminData';

type DisableRoomProps = PageProps & {
  room?: AdminRoom;
  reservations?: Reservation[];
  onBack?: () => void;
  onConfirm?: (decision: DisableRoomDecision) => void | Promise<void>;
};

export default function DisableRoom(properties: DisableRoomProps = {})
{
  const {
    language: providedLanguage,
    onLanguageChange,
    room = previewRooms[0],
    reservations = previewReservations,
    onBack,
    onConfirm,
    ...page
  } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = disableRoomText[language];
  const [policy, setPolicy] = useState('keep');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const now = useNow();
  // API M4: GET /bookings?roomId=:id&status=confirmed -> response.items; include all pages.
  const affected = reservations.filter(
    (booking) =>
      booking.roomId === room.id &&
      booking.status === 'confirmed' &&
      new Date(booking.endsAt).getTime() > now,
  );
  let title = text.enableRoom;
  if (room.active) title = text.disableRoom;

  async function confirm()
  {
    if (busy || !onConfirm || !reason.trim()) return;
    setBusy(true);
    setActionError('');
    try {
      // API M4: DELETE /rooms/:id to disable; PATCH /rooms/:id { active: true } to enable.
      // Missing: one atomic disable-and-cancel operation; reason is not stored currently.
      await onConfirm({
        active: !room.active,
        cancelExisting: room.active && affected.length > 0 && policy === 'cancel',
        reason: reason.trim(),
      });
      onBack?.();
    } catch {
      setActionError(text.actionError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminLayout
      activePage="rooms"
      {...page}
      preview={page.preview ?? properties.room === undefined}
      language={language}
      onLanguageChange={setLanguage}
      title={`${title}: ${room.name}`}
      description={text.roomsDescription}
      actionError={actionError}
    >
      <div style={{ maxWidth: 740 }}>
        <Card>
          {room.active && <Alert variant="warning">{text.disableHint}</Alert>}
          <h2 className="h5">{text.affectedBookings}</h2>
          {affected.length === 0 ? (
            <EmptyState title={text.noAffectedBookings} />
          ) : (
            <ul className="list-unstyled">
              {affected.map((booking) => (
                <li className="py-2 border-bottom" key={booking.id}>
                  <strong>{booking.id}</strong> · {booking.student}
                  <br />
                  <small className="text-secondary">{formatDate(booking.startsAt, language)}</small>
                </li>
              ))}
            </ul>
          )}
          <form
            className="mt-3"
            onSubmit={(event) =>
            {
              event.preventDefault();
              void confirm();
            }}
          >
            <fieldset disabled={busy} className="d-grid gap-3">
              {room.active && affected.length > 0 && (
                <fieldset>
                  <legend className="fs-6">{text.reservations}</legend>
                  <label className="policy-option">
                    <input
                      type="radio"
                      name="booking-policy"
                      value="keep"
                      checked={policy === 'keep'}
                      onChange={() => setPolicy('keep')}
                    />
                    {text.keepBookings}
                  </label>
                  <label className="policy-option">
                    <input
                      type="radio"
                      name="booking-policy"
                      value="cancel"
                      checked={policy === 'cancel'}
                      onChange={() => setPolicy('cancel')}
                    />
                    {text.cancelBookings}
                  </label>
                </fieldset>
              )}
              <Textarea
                id="disable-reason"
                label={text.reason}
                required
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
              <div className="d-flex flex-wrap gap-2">
                <Button
                  type="submit"
                  variant={room.active ? 'danger' : 'primary'}
                  disabled={!onConfirm || !reason.trim()}
                  loading={busy}
                >
                  {text.confirm} · {title}
                </Button>
                <Button variant="outline-secondary" disabled={!onBack || busy} onClick={onBack}>
                  {text.cancel}
                </Button>
              </div>
            </fieldset>
          </form>
        </Card>
      </div>
    </AdminLayout>
  );
}
