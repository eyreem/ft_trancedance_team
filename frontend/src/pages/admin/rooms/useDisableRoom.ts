import { useState } from 'react';
import { useNavigate } from 'react-router';
import { bookingsPath, getAllBookings, type ApiBooking } from '../../../api/admin/reservations';
import { disableRoom, enableRoom, type AdminRoom } from '../../../api/admin/rooms';
import { disableRoomText } from '../../../i18n/admin/disableRoom';
import { errorMessage, useNow } from '../adminHelpers';
import { type PageProps } from '../AdminLayout';
import { useAdminData } from '../useAdminData';

export type DisableRoomProps = PageProps & {
  room: AdminRoom;
};

export function useDisableRoom({ room, language }: DisableRoomProps) {
  const navigate = useNavigate();
  const onBack = () => navigate('/admin/rooms');
  const text = disableRoomText[language];
  const api = useAdminData<ApiBooking[]>(
    bookingsPath(new URLSearchParams({ roomId: room.id, period: 'upcoming', status: 'confirmed' })),
    getAllBookings,
  );
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const now = useNow();
  const affected = (api.data ?? []).filter((booking) => booking.status === 'confirmed' && Date.parse(booking.startsAt) > now);
  const title = room.active ? text.disableRoom : text.enableRoom;

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setActionError('');
    try {
      if (room.active) await disableRoom(room.id);
      else await enableRoom(room.id);

      onBack();
    } catch (error) {
      setActionError(errorMessage(error, text.actionError));
    } finally {
      setBusy(false);
    }
  }

  return {
    onBack,
    text,
    api,
    busy,
    actionError,
    affected,
    title,
    confirm,
  };
}
