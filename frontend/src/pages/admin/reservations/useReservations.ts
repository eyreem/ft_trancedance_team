import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { bookingPath, bookingsPath, cancelReservation, getAllBookings, type ApiBooking as Booking } from '../../../api/admin/reservations';
import { roomsPath, type AdminRoom } from '../../../api/admin/rooms';
import { reservationsText } from '../../../i18n/admin/reservations';
import type { Language } from '../../../i18n/languages';
import { campusMidnight, downloadCsv, errorMessage, useNow } from '../adminHelpers';
import { useAdminData } from '../useAdminData';

export function useReservations(language: Language) {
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
  const bookingsApi = useAdminData<{ items: Booking[]; total: number }>(selectedId || invalidRange ? '' : bookingsPath(query));
  const roomsApi = useAdminData<AdminRoom[]>(selectedId ? '' : roomsPath);
  const selectedApi = useAdminData<Booking>(selectedId ? bookingPath(selectedId) : '');
  const selected = selectedApi.data;
  const rows = bookingsApi.data?.items ?? [];
  const total = bookingsApi.data?.total ?? 0;
  const rooms = roomsApi.data ?? [];
  const loading = selectedId
    ? selectedApi.loading && !selected
    : (bookingsApi.loading && !bookingsApi.data) || (roomsApi.loading && !roomsApi.data);
  const loadError = selectedId ? selectedApi.error : bookingsApi.error || roomsApi.error;
  function setSelectedId(id: string) {
    setParams(id ? { bookingId: id } : {});
  }
  function reload() {
    bookingsApi.reload();
    selectedApi.reload();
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
      const bookings = await getAllBookings(bookingsPath(query));
      downloadCsv(
        'bookit-reservations.csv',
        ['id', 'student', 'room', 'startsAt', 'endsAt', 'status'],
        bookings.map((booking) => [
          booking.id,
          studentEmail(booking),
          booking.room.name,
          booking.startsAt,
          booking.endsAt,
          bookingStatus(booking),
        ]),
      );
    } catch (error) {
      setActionError(errorMessage(error, 'network'));
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    if (busy || !selected || !canCancel(selected)) return;
    setBusy(true);
    setActionError('');

    try {
      await cancelReservation(selected.id);

      setSelectedId('');
      setPageNumber(1);
      bookingsApi.reload();
    } catch (error) {
      setActionError(errorMessage(error, 'network'));
    } finally {
      setBusy(false);
    }
  }

  const hasFilters = Boolean(range.start || range.end || roomId || status);

  return {
    text,
    selectedId,
    range,
    setRange,
    roomId,
    setRoomId,
    status,
    setStatus,
    pageNumber,
    setPageNumber,
    cancelling,
    setCancelling,
    busy,
    actionError,
    invalidRange,
    bookingsApi,
    selectedApi,
    selected,
    rows,
    total,
    rooms,
    loading,
    loadError,
    setSelectedId,
    reload,
    bookingStatus,
    canCancel,
    studentEmail,
    openBooking,
    exportRows,
    cancel,
    hasFilters,
  };
}
