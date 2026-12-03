import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Alert, Button, Input, Select } from '../../components';
import { adminLayoutText } from '../../i18n/admin/adminLayout';
import { reservationsText } from '../../i18n/admin/reservations';
import { apiErrorMessage } from '../../i18n/apiErrors';
import {
  apiRequest,
  useAdminData,
  getAllBookings,
  type ApiBooking as Booking,
} from './adminApi';
import type { AdminRoom } from './adminData';
import { campusTimezone, downloadCsv, useNow, campusMidnight } from './adminHelpers';
import AdminLayout, { type PageProps } from './AdminLayout';
import Pagination from './ui/Pagination';
import Empty from './ui/Empty';
import Panel from './ui/Panel';
import Skeleton from './ui/Skeleton';
import When from './ui/When';

const statusTones = {
  pending: 'warning',
  rejected: 'danger',
  confirmed: 'success',
  cancelled: 'neutral',
  completed: 'neutral',
} as const;

function errorCode(error: unknown) {
  if (error instanceof Error) return error.message;
  return 'network';
}

export default function Reservations({ language }: PageProps) {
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
  const loading = selectedId
    ? selectedApi.loading && !selected
    : (bookingsApi.loading && !bookingsApi.data) || (roomsApi.loading && !roomsApi.data);
  const locked = busy || bookingsApi.loading || selectedApi.loading;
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
      bookingsApi.reload();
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
      bookingsApi.reload();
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
          disabled={locked || Date.parse(booking.startsAt) <= now}
          onClick={() => void review(booking, 'approve')}
        >
          {text.approveRequest}
        </Button>
        <Button
          variant="outline-secondary"
          disabled={locked}
          onClick={() => void review(booking, 'reject')}
        >
          {text.rejectRequest}
        </Button>
      </>
    );
  }

  if (selectedId && !selected) {
    return (
      <AdminLayout
        language={language}
        back
        activePage="reservations"
        title={text.viewDetails}
        loading={loading}
        error={loadError}
        onRetry={selectedApi.reload}
      />
    );
  }

  if (selected) {
    const state = bookingStatus(selected);
    return (
      <AdminLayout
        language={language}
        back
        activePage="reservations"
        title={`${cancelling ? text.cancelReservation : text.viewDetails} #${selected.id.slice(0, 8)}`}
        description={text.reservationsDescription}
        loading={loading}
        error={loadError ? errorMessage(loadError) : undefined}
        onRetry={() => reload()}
        actionError={actionError ? errorMessage(actionError) : undefined}
      >
        <Panel
          className="admin-narrow"
          title={<bdi>{selected.room.name}</bdi>}
          action={<span className={`admin-status is-${statusTones[state]}`}>{text[state]}</span>}
        >
          <div className="admin-form">
            <dl className="admin-facts">
              <div>
                <dt>{text.date}</dt>
                <dd><When start={selected.startsAt} end={selected.endsAt} language={language} /></dd>
              </div>
              <div>
                <dt>{text.student}</dt>
                <dd>
                  {selected.user?.name && <strong><bdi>{selected.user.name}</bdi></strong>}
                  <bdi>{studentEmail(selected)}</bdi>
                </dd>
              </div>
              <div>
                <dt>{text.room}</dt>
                <dd>
                  <strong><bdi>{selected.room.name}</bdi></strong>
                  <bdi>{selected.room.location}</bdi>
                </dd>
              </div>
            </dl>

            {selected.status === 'pending' && <Alert variant="info">{text.reviewHint}</Alert>}

            {cancelling ? (
              <>
                <Alert variant="warning">{text.cancellationHint}</Alert>
                <div className="admin-form-actions">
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
              </>
            ) : (
              <div className="admin-form-actions">
                {reviewActions(selected)}
                {canCancel(selected) && (
                  <Button
                    variant="outline-secondary"
                    className="admin-btn-danger"
                    onClick={() => setCancelling(true)}
                  >
                    {text.cancelReservation}
                  </Button>
                )}
                <Button variant="outline-secondary" onClick={() => setSelectedId('')}>
                  {text.cancel}
                </Button>
              </div>
            )}
          </div>
        </Panel>
      </AdminLayout>
    );
  }
  const hasFilters = Boolean(range.start || range.end || roomId || status);

  return (
    <AdminLayout
      language={language}
      activePage="reservations"
      title={text.reservations}
      description={text.reservationsDescription}
      error={loadError ? errorMessage(loadError) : undefined}
      onRetry={() => reload()}
      actionError={actionError ? errorMessage(actionError) : undefined}
      actions={
        <Button
          variant="outline-secondary"
          disabled={busy || invalidRange || !rows.length}
          onClick={exportRows}
        >
          <i className="bi bi-download" aria-hidden="true" />
          {text.exportCsv}
        </Button>
      }
    >
      <Panel flush>
        <div className="admin-filters">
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
        {loading ? (
          <Skeleton label={adminLayoutText[language].loading} />
        ) : rows.length === 0 ? (
          <Empty icon="calendar-event" title={text.noResults} action={hasFilters && (
            <Button
              variant="outline-secondary"
              onClick={() => {
                setRange({ start: '', end: '' });
                setRoomId('');
                setStatus('');
                setPageNumber(1);
              }}
            >
              {adminLayoutText[language].clearFilters}
            </Button>
          )} />
        ) : (
          <div className="admin-table-wrap is-wide">
            <table className="admin-table" role="table">
              <caption className="visually-hidden">{text.reservations}</caption>
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col" className="is-main">{text.room}</th>
                  <th role="columnheader" scope="col">{text.student}</th>
                  <th role="columnheader" scope="col">{`${text.date} · ${campusTimezone}`}</th>
                  <th role="columnheader" scope="col">{text.status}</th>
                  <th role="columnheader" scope="col" className="is-actions">{text.actions}</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {rows.map((booking) => {
                  const state = bookingStatus(booking);
                  return (
                    <tr key={booking.id} role="row">
                      <td role="cell" className="is-main" data-label={text.room}>
                        <div className="admin-cell">
                          <strong><bdi>{booking.room.name}</bdi></strong>
                          <span className="admin-code" title={booking.id}>{booking.id.slice(0, 8)}</span>
                        </div>
                      </td>
                      <td role="cell" data-label={text.student}>
                        <div className="admin-cell">
                          {booking.user?.name && <bdi>{booking.user.name}</bdi>}
                          <small className={booking.user?.name ? undefined : 'is-only'}><bdi>{studentEmail(booking)}</bdi></small>
                        </div>
                      </td>
                      <td role="cell" data-label={`${text.date} · ${campusTimezone}`}><When start={booking.startsAt} end={booking.endsAt} language={language} /></td>
                      <td role="cell" data-label={text.status}><span className={`admin-status is-${statusTones[state]}`}>{text[state]}</span></td>
                      <td role="cell" className="is-actions" data-label={text.actions}>
                        <div className="admin-row-actions">
                          {reviewActions(booking)}
                          <Button variant="soft" onClick={() => openBooking(booking)}>{text.viewDetails}</Button>
                          {canCancel(booking) && (
                            <Button
                              variant="outline-secondary"
                              className="admin-btn-danger"
                              disabled={busy}
                              onClick={() => openBooking(booking, true)}
                            >
                              {text.cancelReservation}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {(pageNumber > 1 || total > 0) && (
          <Pagination
            language={language}
            page={pageNumber}
            pageSize={20}
            total={total}
            disabled={bookingsApi.loading}
            onChange={setPageNumber}
          />
        )}
      </Panel>
    </AdminLayout>
  );
}
