import { useContext, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Alert, Button, Card, Input, Select, StatusBadge, statusTone, TableCell, TableRow } from '../../../components';
import { bookingPath, bookingsPath, cancelReservation, getAllBookings, type ApiBooking } from '../../../api/admin/reservations';
import { roomsPath, type AdminRoom } from '../../../api/admin/rooms';
import { reservationsText } from '../../../language/translations/admin/reservations';
import { SessionContext } from '../../../auth/Session';
import { campusMidnight, campusTimezone } from '../../../campusTime';
import { errorCode, pageSize, useNow } from '../adminHelpers';
import { downloadCsv } from '../csvFiles';
import ContentPage, { type PageProps } from '../components/ContentPage';
import TablePage from '../components/TablePage';
import Pagination from '../components/Pagination';
import When from '../components/When';
import { useAdminData } from '../useAdminData';
import BookingLimits from './BookingLimits';

type Text = (typeof reservationsText)['en'];

function getBookingStatus(booking: ApiBooking, now: number): ApiBooking['status'] | 'completed' {
  if (booking.status === 'confirmed' && Date.parse(booking.endsAt) <= now) return 'completed';
  return booking.status;
}

function canCancel(booking: ApiBooking, now: number) {
  return booking.status === 'confirmed' && Date.parse(booking.startsAt) > now;
}

function getStudentEmail(booking: ApiBooking, text: Text) {
  if (booking.userId === null) return text.unlinkedUser;
  return booking.user?.email ?? text.unknownStudent;
}

export default function Reservations({ language }: PageProps) {
  const text = reservationsText[language];
  const now = useNow();
  const [urlParams, setUrlParams] = useSearchParams();
  const selectedBookingId = urlParams.get('bookingId') ?? '';
  const isAdmin = useContext(SessionContext)?.user?.role === 'ADMIN';
  const isEditingLimits = isAdmin && urlParams.has('limits');

  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [roomFilter, setRoomFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [pageNumber, setPageNumber] = useState(1);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const isRangeInvalid = Boolean(dateRange.start && dateRange.end && dateRange.end < dateRange.start);
  const bookingsQuery = new URLSearchParams({ page: String(pageNumber), pageSize: String(pageSize), order: 'desc' });
  if (roomFilter) bookingsQuery.set('roomId', roomFilter);
  if (dateRange.start) bookingsQuery.set('from', campusMidnight(dateRange.start));
  if (dateRange.end) bookingsQuery.set('to', campusMidnight(dateRange.end, 1));
  if (statusFilter) bookingsQuery.set('status', statusFilter === 'completed' ? 'confirmed' : statusFilter);
  if (statusFilter === 'completed') bookingsQuery.set('period', 'past');
  if (statusFilter === 'confirmed') bookingsQuery.set('period', 'active');

  const bookingsRequest = useAdminData<{ items: ApiBooking[]; total: number }>(
    selectedBookingId || isRangeInvalid ? '' : bookingsPath(bookingsQuery),
  );
  const roomsRequest = useAdminData<AdminRoom[]>(selectedBookingId ? '' : roomsPath);
  const selectedRequest = useAdminData<ApiBooking>(selectedBookingId ? bookingPath(selectedBookingId) : '');
  const selectedBooking = selectedRequest.data;
  const bookings = bookingsRequest.data?.items ?? [];
  const rooms = roomsRequest.data ?? [];
  const hasFilters = Boolean(dateRange.start || dateRange.end || roomFilter || statusFilter);

  function changeStartDate(start: string) {
    const keepEnd = !dateRange.end || start <= dateRange.end;
    setDateRange({ start, end: keepEnd ? dateRange.end : '' });
    setPageNumber(1);
  }

  function changeEndDate(end: string) {
    setDateRange({ ...dateRange, end });
    setPageNumber(1);
  }

  function changeRoom(roomId: string) {
    setRoomFilter(roomId);
    setPageNumber(1);
  }

  function changeStatus(status: string) {
    setStatusFilter(status);
    setPageNumber(1);
  }

  function clearFilters() {
    setDateRange({ start: '', end: '' });
    setRoomFilter('');
    setStatusFilter('');
    setPageNumber(1);
  }

  function reloadList() {
    bookingsRequest.reload();
    roomsRequest.reload();
  }

  function openLimits() {
    setUrlParams({ limits: '' });
  }

  function openBooking(booking: ApiBooking, startCancelling = false) {
    setUrlParams({ bookingId: booking.id });
    setIsCancelling(startCancelling);
    setActionError('');
  }

  function closeBooking() {
    setUrlParams({});
  }

  async function exportCsv() {
    if (isBusy) return;
    setIsBusy(true);
    setActionError('');
    try {
      const allBookings = await getAllBookings(bookingsPath(bookingsQuery));
      downloadCsv(
        'bookit-reservations.csv',
        ['id', 'student', 'room', 'startsAt', 'endsAt', 'status'],
        allBookings.map((booking) => [
          booking.id,
          getStudentEmail(booking, text),
          booking.room.name,
          booking.startsAt,
          booking.endsAt,
          getBookingStatus(booking, now),
        ]),
      );
    } catch (error) {
      setActionError(errorCode(error, 'network'));
    } finally {
      setIsBusy(false);
    }
  }

  async function cancelSelectedBooking() {
    if (isBusy || !selectedBooking || !canCancel(selectedBooking, now)) return;
    setIsBusy(true);
    setActionError('');
    try {
      await cancelReservation(selectedBooking.id);
      closeBooking();
      setPageNumber(1);
      bookingsRequest.reload();
    } catch (error) {
      setActionError(errorCode(error, 'network'));
    } finally {
      setIsBusy(false);
    }
  }

  if (isEditingLimits) return <BookingLimits language={language} />;

  if (selectedBookingId && !selectedBooking) {
    return (
      <ContentPage
        language={language}
        back
        activePage="reservations"
        title={text.viewDetails}
        loading={selectedRequest.isFirstLoad}
        error={selectedRequest.error}
        onRetry={selectedRequest.reload}
      />
    );
  }

  function showCancelQuestion(canCancelNow: boolean) {
    return (
      <>
        <Alert variant="warning">{text.cancellationHint}</Alert>
        <div className="admin-form-actions d-flex flex-wrap gap-3">
          <Button variant="danger" loading={isBusy} onClick={cancelSelectedBooking} disabled={!canCancelNow}>
            {text.cancelReservation}
          </Button>
          <Button variant="outline-secondary" disabled={isBusy} onClick={() => setIsCancelling(false)}>
            {text.cancel}
          </Button>
        </div>
      </>
    );
  }

  function showDetailButtons(canCancelNow: boolean) {
    return (
      <div className="admin-form-actions d-flex flex-wrap gap-3">
        {canCancelNow && (
          <Button variant="outline-danger" onClick={() => setIsCancelling(true)}>{text.cancelReservation}</Button>
        )}
        <Button variant="outline-secondary" onClick={closeBooking}>{text.cancel}</Button>
      </div>
    );
  }

  function showBookingDetails(selectedBooking: ApiBooking) {
    const status = getBookingStatus(selectedBooking, now);
    const studentEmail = getStudentEmail(selectedBooking, text);
    const canCancelNow = canCancel(selectedBooking, now);

    return (
      <ContentPage
        language={language}
        back
        activePage="reservations"
        title={isCancelling ? text.cancelReservation : text.viewDetails}
        loading={selectedRequest.isFirstLoad}
        error={selectedRequest.error}
        onRetry={selectedRequest.reload}
        actionError={actionError}
      >
        <Card

          title={<bdi>{selectedBooking.room.name}</bdi>}
          action={<StatusBadge tone={statusTone[status]}>{text[status]}</StatusBadge>}
        >
          <div className="admin-form d-grid gap-4">
            <dl className="row row-cols-1 row-cols-sm-2 row-cols-lg-3 g-3 m-0 text-break">
              <div>
                <dt className="small fw-semibold text-body-secondary">{text.date}</dt>
                <dd className="d-grid m-0"><When start={selectedBooking.startsAt} end={selectedBooking.endsAt} language={language} /></dd>
              </div>
              <div>
                <dt className="small fw-semibold text-body-secondary">{text.student}</dt>
                <dd className="d-grid m-0">
                  {selectedBooking.user?.name && <strong><bdi>{selectedBooking.user.name}</bdi></strong>}
                  <bdi>{studentEmail}</bdi>
                </dd>
              </div>
              <div>
                <dt className="small fw-semibold text-body-secondary">{text.room}</dt>
                <dd className="d-grid m-0">
                  <strong><bdi>{selectedBooking.room.name}</bdi></strong>
                  <bdi>{selectedBooking.room.location}</bdi>
                </dd>
              </div>
            </dl>

            {isCancelling ? showCancelQuestion(canCancelNow) : showDetailButtons(canCancelNow)}
          </div>
        </Card>
      </ContentPage>
    );
  }

  if (selectedBooking) return showBookingDetails(selectedBooking);

  const listError = bookingsRequest.error || roomsRequest.error;
  const isListLoading = bookingsRequest.isFirstLoad || roomsRequest.isFirstLoad;

  function showTopButtons() {
    return (
      <>
        {isAdmin && (
          <Button variant="outline-secondary" onClick={openLimits}>
            <i className="bi bi-sliders" aria-hidden="true" />
            {text.bookingLimits}
          </Button>
        )}
        <Button variant="outline-secondary" disabled={isBusy || isRangeInvalid || !bookings.length} onClick={exportCsv}>
          <i className="bi bi-download" aria-hidden="true" />
          {text.exportCsv}
        </Button>
      </>
    );
  }

  function showFilters() {
    return (
      <>
        <Input
          id="reservation-start"
          label={`${text.date} · ${text.from}`}
          type="date"
          value={dateRange.start}
          onChange={(event) => changeStartDate(event.target.value)}
        />
        <Input
          id="reservation-end"
          label={`${text.date} · ${text.to}`}
          type="date"
          value={dateRange.end}
          min={dateRange.start || undefined}
          error={isRangeInvalid ? text.dateError : undefined}
          onChange={(event) => changeEndDate(event.target.value)}
        />
        <Select
          id="reservation-room"
          label={text.room}
          value={roomFilter}
          onChange={(event) => changeRoom(event.target.value)}
        >
          <option value="">{text.all}</option>
          {rooms.map((room) => (
            <option key={room.id} value={room.id}>{room.name}</option>
          ))}
        </Select>
        <Select
          id="reservation-status"
          label={text.status}
          value={statusFilter}
          onChange={(event) => changeStatus(event.target.value)}
        >
          <option value="">{text.allStatuses}</option>
          {(['confirmed', 'cancelled', 'completed'] as const).map((status) => (
            <option key={status} value={status}>{text[status]}</option>
          ))}
        </Select>
      </>
    );
  }

  function showPagination() {
    return (
      (pageNumber > 1 || (bookingsRequest.data?.total ?? 0) > 0) && (
        <Pagination
          language={language}
          page={pageNumber}
          pageSize={pageSize}
          total={bookingsRequest.data?.total ?? 0}
          disabled={bookingsRequest.loading}
          onChange={setPageNumber}
        />
      )
    );
  }

  function showBookingRow(booking: ApiBooking) {
    const status = getBookingStatus(booking, now);
    return (
      <TableRow key={booking.id}>
        <TableCell label={text.room} kind="main">
          <strong><bdi>{booking.room.name}</bdi></strong>
        </TableCell>
        <TableCell label={text.student}>
          <div className="d-flex flex-column align-items-start text-break">
            {booking.user?.name && <bdi>{booking.user.name}</bdi>}
            <span className={booking.user?.name ? 'small text-body-secondary' : undefined}>
              <bdi>{getStudentEmail(booking, text)}</bdi>
            </span>
          </div>
        </TableCell>
        <TableCell label={`${text.date} · ${campusTimezone}`}>
          <When start={booking.startsAt} end={booking.endsAt} language={language} />
        </TableCell>
        <TableCell label={text.status}>
          <StatusBadge tone={statusTone[status]}>{text[status]}</StatusBadge>
        </TableCell>
        <TableCell label={text.actions} kind="actions">
          <div className="admin-row-actions d-flex gap-2">
            <Button variant="soft" onClick={() => openBooking(booking)}>{text.viewDetails}</Button>
            {canCancel(booking, now) && (
              <Button variant="outline-danger" disabled={isBusy} onClick={() => openBooking(booking, true)}>
                {text.cancelReservation}
              </Button>
            )}
          </div>
        </TableCell>
      </TableRow>
    );
  }

  return (
    <TablePage
      language={language}
      activePage="reservations"
      title={text.reservations}
      error={listError}
      onRetry={reloadList}
      actionError={actionError}
      actions={showTopButtons()}
      loading={isListLoading}
      filters={showFilters()}
      columns={[text.room, text.student, `${text.date} · ${campusTimezone}`, text.status, text.actions]}
      isEmpty={bookings.length === 0}
      emptyIcon="calendar-event"
      emptyTitle={text.noResults}
      onClearFilters={hasFilters ? clearFilters : undefined}
      pagination={showPagination()}
    >
      {bookings.map((booking) => showBookingRow(booking))}
    </TablePage>
  );
}
