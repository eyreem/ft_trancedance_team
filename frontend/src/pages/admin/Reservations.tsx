import { useState } from 'react';
import { Alert, Button, Card, Input, Select, Table, Textarea } from '../../components';
import { reservationsText } from '../../i18n/admin/reservations';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import { downloadCsv, formatDate, withinDates } from './adminHelpers';
import { previewReservations, previewRooms } from './adminData';
import type { AdminRoom, Reservation } from './adminData';

type ReservationsProps = PageProps & {
  reservations?: Reservation[];
  rooms?: AdminRoom[];
  onCancel?: (booking: Reservation, reason: string) => void | Promise<void>;
};
const statusColors = {
  confirmed: 'success',
  cancelled: 'secondary',
  completed: 'success',
} as const;

export default function Reservations(properties: ReservationsProps = {})
{
  const {
    language: providedLanguage,
    onLanguageChange,
    reservations,
    rooms = previewRooms,
    onCancel,
    ...page
  } = properties;

  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = reservationsText[language];
  const [range, setRange] = useState({ start: '', end: '' });
  const [roomId, setRoomId] = useState('');
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState<Reservation | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  let preview = page.preview;
  if (preview === undefined) preview = reservations === undefined;
  const invalidRange = Boolean(range.start && range.end && range.end < range.start);
  // API M4: GET /bookings with roomId/status/from/to/page/pageSize -> items and total.
  let reservationList = reservations;
  if (!reservationList) reservationList = previewReservations;

  const rows = reservationList
    .filter((booking) =>
    {
      if (invalidRange) return false;

      const matchesRoom = roomId === '' || booking.roomId === roomId;
      const matchesStatus = status === '' || booking.status === status;
      const matchesDates = withinDates(booking.startsAt, range.start, range.end);

      return matchesRoom && matchesStatus && matchesDates;
    })
    .sort((firstBooking, secondBooking) =>
      secondBooking.startsAt.localeCompare(firstBooking.startsAt),
    );
  function roomName(id: string)
  {
    const room = rooms.find((room) => room.id === id);
    if (!room) return '—';
    return room.name;
  }

  function openBooking(booking: Reservation, cancel = false)
  {
    setSelected(booking);
    setCancelling(cancel);
    setReason('');
  }

  function exportRows()
  {
    downloadCsv(
      'bookit-reservations.csv',
      ['id', 'student', 'room', 'startsAt', 'endsAt', 'status'],
      rows.map((booking) => [
        booking.id,
        booking.student,
        roomName(booking.roomId),
        booking.startsAt,
        booking.endsAt,
        booking.status,
      ]),
    );
  }

  async function cancel()
  {
    if (busy || !selected || !onCancel || !reason.trim()) return;
    setBusy(true);
    setActionError('');
    try {
      // API M4: PATCH /bookings/:id/cancel; the current endpoint does not store a reason.
      await onCancel(selected, reason.trim());
      setSelected(null);
    } catch {
      setActionError(text.actionError);
    } finally {
      setBusy(false);
    }
  }

  if (selected) {
    return (
      <AdminLayout
        activePage="reservations"
        {...page}
        language={language}
        onLanguageChange={setLanguage}
        title={`${cancelling ? text.cancelReservation : text.viewDetails} #${selected.id}`}
        description={text.reservationsDescription}
        preview={preview}
        actionError={actionError}
      >
        <Card>
          <h2 className="h5">
            {roomName(selected.roomId)} · <bdi>{selected.student}</bdi>
          </h2>
          <p className="small text-secondary">
            {formatDate(selected.startsAt, language)} → {formatDate(selected.endsAt, language)}
          </p>
          <span className={`badge text-bg-${statusColors[selected.status]}`}>
            {text[selected.status]}
          </span>
          {cancelling ? (
            <form
              className="mt-4"
              onSubmit={(event) =>
              {
                event.preventDefault();
                void cancel();
              }}
            >
              <fieldset disabled={busy}>
                <Textarea
                  id="cancellation-reason"
                  label={text.reason}
                  value={reason}
                  required
                  onChange={(event) => setReason(event.target.value)}
                />
                <div className="mt-3">
                  <Alert variant="warning">{text.cancellationHint}</Alert>
                </div>
                <div className="d-flex flex-wrap gap-2">
                  <Button
                    type="submit"
                    variant="danger"
                    loading={busy}
                    disabled={!onCancel || !reason.trim()}
                  >
                    {text.cancelReservation}
                  </Button>
                  <Button variant="outline-secondary" onClick={() => setSelected(null)}>
                    {text.cancel}
                  </Button>
                </div>
              </fieldset>
            </form>
          ) : (
            <div className="d-flex flex-wrap gap-2 mt-4">
              {selected.status === 'confirmed' && (
                <Button variant="danger" disabled={!onCancel} onClick={() => setCancelling(true)}>
                  {text.cancelReservation}
                </Button>
              )}
              <Button variant="outline-secondary" onClick={() => setSelected(null)}>
                {text.cancel}
              </Button>
            </div>
          )}
        </Card>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      activePage="reservations"
      {...page}
      language={language}
      onLanguageChange={setLanguage}
      title={text.reservations}
      description={text.reservationsDescription}
      preview={preview}
      actionError={actionError}
      actions={
        <Button
          variant="outline-secondary"
          disabled={invalidRange || !rows.length}
          onClick={exportRows}
        >
          {text.exportCsv}
        </Button>
      }
    >
      <Card className="filters-card">
        <div className="row g-3">
          <div className="col-12 col-lg-6">
            <fieldset>
              <legend className="fs-6">{text.date}</legend>
              <div className="row g-3">
                <div className="col-sm-6">
                  <Input
                    id="reservation-start"
                    label={text.from}
                    type="date"
                    value={range.start}
                    onChange={(event) =>
                    {
                      const start = event.target.value;
                      setRange({
                        start,
                        end: range.end && start > range.end ? '' : range.end,
                      });
                    }}
                  />
                </div>
                <div className="col-sm-6">
                  <Input
                    id="reservation-end"
                    label={text.to}
                    type="date"
                    value={range.end}
                    min={range.start || undefined}
                    error={invalidRange ? text.dateError : undefined}
                    onChange={(event) =>
                    {
                      setRange({
                        ...range,
                        end: event.target.value,
                      });
                    }}
                  />
                </div>
              </div>
            </fieldset>
          </div>
          <div className="col-6 col-lg-3">
            <Select
              id="reservation-room"
              label={text.room}
              value={roomId}
              onChange={(event) => setRoomId(event.target.value)}
            >
              <option value="">{text.all}</option>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="col-6 col-lg-3">
            <Select
              id="reservation-status"
              label={text.status}
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="">{text.allStatuses}</option>
              {(['confirmed', 'cancelled', 'completed'] as const).map((value) => (
                <option key={value} value={value}>
                  {text[value]}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>
      {invalidRange && <Alert variant="warning">{text.dateError}</Alert>}
      <Card>
        <Table
          caption={text.reservations}
          rows={rows}
          getRowKey={(booking) => booking.id}
          emptyMessage={text.noResults}
          columns={[
            {
              key: 'id',
              header: text.reservations,
              render: (booking) => (
                <>
                  <strong>{booking.id}</strong>
                  <p className="small text-secondary mb-0">{roomName(booking.roomId)}</p>
                </>
              ),
            },
            {
              key: 'student',
              header: text.student,
              render: (booking) => <bdi>{booking.student}</bdi>,
            },
            {
              key: 'start',
              header: `${text.date} · Africa/Casablanca`,
              render: (booking) => (
                <>
                  <time dateTime={booking.startsAt}>{formatDate(booking.startsAt, language)}</time>
                  <br />
                  <time className="small text-secondary" dateTime={booking.endsAt}>
                    {formatDate(booking.endsAt, language)}
                  </time>
                </>
              ),
            },
            {
              key: 'status',
              header: text.status,
              render: (booking) => (
                <span className={`badge text-bg-${statusColors[booking.status]}`}>
                  {text[booking.status]}
                </span>
              ),
            },
            {
              key: 'actions',
              header: text.actions,
              render: (booking) => (
                <div className="d-flex gap-2 flex-wrap">
                  <Button variant="link" onClick={() => openBooking(booking)}>
                    {text.viewDetails}
                  </Button>
                  {booking.status === 'confirmed' && (
                    <Button
                      variant="link"
                      disabled={!onCancel || busy}
                      onClick={() => openBooking(booking, true)}
                    >
                      {text.cancelReservation}
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Card>
    </AdminLayout>
  );
}
