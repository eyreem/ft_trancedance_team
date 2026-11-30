import { useSearchParams } from 'react-router';
import { useState } from 'react';
import { Alert, Button, Card, Input, Select, Table, type TableColumn } from '../../components';
import { apiErrorMessage } from '../../i18n/apiErrors';
import { usersText } from '../../i18n/admin/users';
import { reservationsText } from '../../i18n/admin/reservations';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout from './AdminLayout';
import { downloadCsv, formatDate, useNow, campusMidnight } from './adminHelpers';

import {
  apiRequest,
  useAdminData,
  getAllBookings,
  type ApiBooking as Booking,
} from './adminApi';
import type { AdminRoom } from './adminData';

const statusColors = {
  pending: 'warning',
  rejected: 'danger',
  confirmed: 'success',
  cancelled: 'secondary',
  completed: 'success',
} as const;

function errorCode(error: unknown) {
  if (error instanceof Error) return error.message;
  return 'network';
}

export default function Reservations() {
  const { language, setLanguage } = useLanguage();
  const text = reservationsText[language];
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const selectedId = params.get('bookingId') ?? '';
  const [range, setRange] = useState({ start: '', end: '' });
  const [roomId, setRoomId] = useState('');
  const [status, setStatus] = useState('');
  const [pageNumber, setPageNumber] = useState(1);
  const [cancelling, setCancelling] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const invalidRange = Boolean(range.start && range.end && range.end < range.start);
  const query = new URLSearchParams({ page: String(pageNumber), pageSize: '20', order: 'desc' });
  if (roomId) query.set('roomId', roomId);
  if (range.start) query.set('from', campusMidnight(range.start));
  if (range.end) query.set('to', campusMidnight(range.end, 1));
  if (status) query.set('status', status === 'completed' ? 'confirmed' : status);
  if (status === 'completed') query.set('period', 'past');
  if (status === 'confirmed') query.set('period', 'active');
  const bookingsApi = useAdminData<{ items: Booking[]; total: number }>(
    selectedId || invalidRange ? '' : `bookings?${query}`,
  );
  const roomsApi = useAdminData<AdminRoom[]>(selectedId ? '' : 'rooms');
  const selectedApi = useAdminData<Booking>(selectedId ? `bookings/${selectedId}` : '');
  const selected = selectedApi.data;
  const rows = bookingsApi.data?.items ?? [];
  const total = bookingsApi.data?.total ?? 0;
  const rooms = roomsApi.data ?? [];
  const loading = selectedId ? selectedApi.loading : bookingsApi.loading || roomsApi.loading;
  const loadError = selectedId ? selectedApi.error : bookingsApi.error || roomsApi.error;
  function setSelectedId(id: string) {
    setParams(id ? { bookingId: id } : {});
  }
  function reload() {
    bookingsApi.reload();
    selectedApi.reload();
  }

  function errorMessage(code: string) {
    return apiErrorMessage(code, language) || text.actionError;
  }

  function bookingStatus(booking: Booking): Booking['status'] | 'completed' {
    if (booking.status !== 'confirmed') return booking.status;
    if (Date.parse(booking.endsAt) <= now) return 'completed';
    return 'confirmed';
  }

  function canCancel(booking: Booking) {
    return booking.status === 'confirmed' && Date.parse(booking.startsAt) > now;
  }

  function studentEmail(booking: Booking) {
    if (booking.userId === null) return text.unlinkedUser;
    return booking.user?.email ?? text.unknownStudent;
  }

  function openBooking(booking: Booking, cancel = false) {
    setSelectedId(booking.id);
    setCancelling(cancel);
    setActionError('');
  }

  async function exportRows() {
    if (busy) return;
    setBusy(true);
    setActionError('');
    try {
      const bookings = await getAllBookings(`bookings?${query}`);
      downloadCsv('bookit-reservations.csv', ['id', 'student', 'room', 'startsAt', 'endsAt', 'status'],
        bookings.map((booking) => [booking.id, studentEmail(booking), booking.room.name,
          booking.startsAt, booking.endsAt, bookingStatus(booking)]));
    } catch (error) {
      setActionError(errorCode(error));
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    if (busy || !selected || !canCancel(selected)) return;
    setBusy(true);
    setActionError('');

    try {
      await apiRequest(`bookings/${selected.id}/cancel`, { method: 'PATCH' });
      setSelectedId('');
      setPageNumber(1);
      reload();
    } catch (error) {
      setActionError(errorCode(error));
    } finally {
      setBusy(false);
    }
  }

  async function review(booking: Booking, action: 'approve' | 'reject') {
    if (busy || booking.status !== 'pending') return;
    setBusy(true);
    setActionError('');
    try {
      await apiRequest(`bookings/${booking.id}/${action}`, { method: 'PATCH' });
      setSelectedId('');
      setPageNumber(1);
      reload();
    } catch (error) {
      setActionError(errorCode(error));
      reload();
    } finally {
      setBusy(false);
    }
  }

  function reviewActions(booking: Booking) {
    if (booking.status !== 'pending') return null;
    return (
      <>
        <Button
          disabled={busy || Date.parse(booking.startsAt) <= now}
          onClick={() => void review(booking, 'approve')}
        >
          {text.approveRequest}
        </Button>
        <Button
          variant="outline-secondary"
          disabled={busy}
          onClick={() => void review(booking, 'reject')}
        >
          {text.rejectRequest}
        </Button>
      </>
    );
  }

  if (selectedId && !selected) {
    return <AdminLayout activePage="reservations" language={language} onLanguageChange={setLanguage}
      title={text.viewDetails} loading={loading} error={loadError} onRetry={selectedApi.reload}
      actions={<Button variant="outline-secondary" onClick={() => setSelectedId('')}>{text.cancel}</Button>}>{null}</AdminLayout>;
  }

  if (selected) {
    return (
      <AdminLayout
        activePage="reservations"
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
            {selected.room.name} · <bdi>{studentEmail(selected)}</bdi>
          </h2>

          <p className="small text-secondary">
            {formatDate(selected.startsAt, language)} → {formatDate(selected.endsAt, language)}
          </p>

          <span className={`badge text-bg-${statusColors[bookingStatus(selected)]}`}>
            {text[bookingStatus(selected)]}
          </span>
          {selected.status === 'pending' && (
            <p className="mt-3 text-secondary">{text.reviewHint}</p>
          )}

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
              {reviewActions(selected)}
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

  const columns: TableColumn<Booking>[] = [
    {
      key: 'id',
      header: text.reservations,
      render: (booking) => (
        <>
          <strong title={booking.id}>{booking.id.slice(0, 8)}</strong>
          <p className="small text-secondary mb-0">{booking.room.name}</p>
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
          {reviewActions(booking)}
          <Button variant="link" onClick={() => openBooking(booking)}>
            {text.viewDetails}
          </Button>

          {canCancel(booking) && (
            <Button variant="link" disabled={busy} onClick={() => openBooking(booking, true)}>
              {text.cancelReservation}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <AdminLayout
      activePage="reservations"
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
          disabled={busy || invalidRange || !rows.length}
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
                setPageNumber(1);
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
                setPageNumber(1);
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
              onChange={(event) => { setRoomId(event.target.value); setPageNumber(1); }}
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
              onChange={(event) => { setStatus(event.target.value); setPageNumber(1); }}
            >
              <option value="">{text.allStatuses}</option>

              {(['pending', 'confirmed', 'cancelled', 'rejected', 'completed'] as const).map(
                (value) => (
                  <option key={value} value={value}>
                    {text[value]}
                  </option>
                ),
              )}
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
          columns={columns}
        />
      </Card>
      {(pageNumber > 1 || total > 20) && (
        <div className="d-flex justify-content-end gap-2 mt-3">
          <Button variant="outline-secondary" disabled={loading || pageNumber === 1}
            onClick={() => setPageNumber(pageNumber - 1)}>{usersText[language].previous}</Button>
          <Button variant="outline-secondary" disabled={loading || pageNumber * 20 >= total}
            onClick={() => setPageNumber(pageNumber + 1)}>{usersText[language].next}</Button>
        </div>
      )}
    </AdminLayout>
  );
}
