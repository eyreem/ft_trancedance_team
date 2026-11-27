import { useSearchParams } from 'react-router';
import { useState } from 'react';
import { Alert, Button, Card, Input, Select, Table } from '../../components';
import { reservationsText } from '../../i18n/admin/reservations';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import { downloadCsv, formatDate, useNow, withinDates } from './adminHelpers';

import {
  apiRequest,
  useAdminData,
  getAllBookings,
  type ApiBooking as Booking,
  type ApiUser,
} from './adminApi';
import type { AdminRoom } from './adminData';

const statusColors = {
  confirmed: 'success',
  cancelled: 'secondary',
  completed: 'success',
} as const;

function errorCode(error: unknown) {
  if (error instanceof Error) return error.message;
  return 'network';
}

export default function Reservations(properties: PageProps = {}) {
  const { language: providedLanguage, onLanguageChange, ...page } = properties;

  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = reservationsText[language];
  const now = useNow();
  const [params] = useSearchParams();

  const bookingsApi = useAdminData<Booking[]>('bookings', getAllBookings);
  const roomsApi = useAdminData<AdminRoom[]>('rooms');
  const usersApi = useAdminData<{ users: ApiUser[] }>('admin/users');
  const bookings = bookingsApi.data ?? [];
  const rooms = roomsApi.data ?? [];
  const users = usersApi.data?.users ?? [];
  const loading = bookingsApi.loading || roomsApi.loading || usersApi.loading;
  const loadError = bookingsApi.error || roomsApi.error || usersApi.error;
  function reload() {
    bookingsApi.reload();
    roomsApi.reload();
    usersApi.reload();
  }
  const [range, setRange] = useState({ start: '', end: '' });
  const [roomId, setRoomId] = useState('');
  const [status, setStatus] = useState('');
  const [selectedId, setSelectedId] = useState(params.get('bookingId') ?? '');
  const selected = bookings.find((booking) => booking.id === selectedId) ?? null;
  const [cancelling, setCancelling] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  function errorMessage(code: string) {
    if (code === '401') return text.loginRequired;
    if (code === '403') return text.accessDenied;
    return text.actionError;
  }

  function bookingStatus(booking: Booking): 'confirmed' | 'cancelled' | 'completed' {
    if (booking.status === 'cancelled') return 'cancelled';
    if (Date.parse(booking.endsAt) <= now) return 'completed';
    return 'confirmed';
  }

  function canCancel(booking: Booking) {
    return booking.status === 'confirmed' && Date.parse(booking.startsAt) > now;
  }

  function roomName(id: string) {
    const room = rooms.find((room) => room.id === id);
    if (!room) return '—';
    return room.name;
  }

  function studentEmail(booking: Booking) {
    if (booking.userId === null) return text.apiBooking;
    const user = users.find((user) => user.id === booking.userId);
    if (!user) return text.unknownStudent;
    return user.email;
  }

  const invalidRange = Boolean(range.start && range.end && range.end < range.start);
  const rows = bookings
    .filter((booking) => {
      if (invalidRange) return false;
      const matchesRoom = roomId === '' || booking.roomId === roomId;
      const matchesStatus = status === '' || bookingStatus(booking) === status;
      const matchesDates = withinDates(booking.startsAt, range.start, range.end);
      return matchesRoom && matchesStatus && matchesDates;
    })
    .sort((firstBooking, secondBooking) =>
      secondBooking.startsAt.localeCompare(firstBooking.startsAt),
    );

  function openBooking(booking: Booking, cancel = false) {
    setSelectedId(booking.id);
    setCancelling(cancel);
    setActionError('');
  }

  function exportRows() {
    downloadCsv(
      'bookit-reservations.csv',
      ['id', 'student', 'room', 'startsAt', 'endsAt', 'status'],
      rows.map((booking) => [
        booking.id,
        studentEmail(booking),
        roomName(booking.roomId),
        booking.startsAt,
        booking.endsAt,
        bookingStatus(booking),
      ]),
    );
  }

  async function cancel() {
    if (busy || !selected || !canCancel(selected)) return;
    setBusy(true);
    setActionError('');

    try {
      await apiRequest(`bookings/${selected.id}/cancel`, { method: 'PATCH' });
      setSelectedId('');
      reload();
    } catch (error) {
      setActionError(errorCode(error));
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
        title={`${cancelling ? text.cancelReservation : text.viewDetails} #${selected.id.slice(0, 8)}`}
        description={text.reservationsDescription}
        loading={loading}
        error={loadError ? errorMessage(loadError) : undefined}
        onRetry={() => reload()}
        actionError={actionError ? errorMessage(actionError) : undefined}
      >
        <Card>
          <h2 className="h5">
            {roomName(selected.roomId)} · <bdi>{studentEmail(selected)}</bdi>
          </h2>

          <p className="small text-secondary">
            {formatDate(selected.startsAt, language)} → {formatDate(selected.endsAt, language)}
          </p>

          <span className={`badge text-bg-${statusColors[bookingStatus(selected)]}`}>
            {text[bookingStatus(selected)]}
          </span>

          {cancelling ? (
            <div className="mt-4">
              <Alert variant="warning">{text.cancellationHint}</Alert>
              <div className="d-flex flex-wrap gap-2">
                <Button
                  variant="danger"
                  loading={busy}
                  onClick={cancel}
                  disabled={!canCancel(selected)}
                >
                  {text.cancelReservation}
                </Button>
                <Button
                  variant="outline-secondary"
                  disabled={busy}
                  onClick={() => setCancelling(false)}
                >
                  {text.cancel}
                </Button>
              </div>
            </div>
          ) : (
            <div className="d-flex flex-wrap gap-2 mt-4">
              {canCancel(selected) && (
                <Button variant="danger" onClick={() => setCancelling(true)}>
                  {text.cancelReservation}
                </Button>
              )}

              <Button variant="outline-secondary" onClick={() => setSelectedId('')}>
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
      loading={loading}
      error={loadError ? errorMessage(loadError) : undefined}
      onRetry={() => reload()}
      actionError={actionError ? errorMessage(actionError) : undefined}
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
          <div className="col-12 col-md-6 col-lg-3">
            <Input
              id="reservation-start"
              label={`${text.date} · ${text.from}`}
              type="date"
              value={range.start}
              onChange={(event) => {
                const start = event.target.value;
                setRange({
                  start,
                  end: range.end && start > range.end ? '' : range.end,
                });
              }}
            />
          </div>
          <div className="col-12 col-md-6 col-lg-3">
            <Input
              id="reservation-end"
              label={`${text.date} · ${text.to}`}
              type="date"
              value={range.end}
              min={range.start || undefined}
              error={invalidRange ? text.dateError : undefined}
              onChange={(event) => {
                setRange({
                  ...range,
                  end: event.target.value,
                });
              }}
            />
          </div>
          <div className="col-12 col-md-6 col-lg-3">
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
          <div className="col-12 col-md-6 col-lg-3">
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
                  <strong title={booking.id}>{booking.id.slice(0, 8)}</strong>
                  <p className="small text-secondary mb-0">{roomName(booking.roomId)}</p>
                </>
              ),
            },
            {
              key: 'student',
              header: text.student,
              render: (booking) => <bdi>{studentEmail(booking)}</bdi>,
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
                <span className={`badge text-bg-${statusColors[bookingStatus(booking)]}`}>
                  {text[bookingStatus(booking)]}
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

                  {canCancel(booking) && (
                    <Button
                      variant="link"
                      disabled={busy}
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
