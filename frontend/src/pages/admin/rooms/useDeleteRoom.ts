import { useState } from 'react';
import { deleteRoom, type AdminRoom } from '../../../api/admin/rooms';
import { deleteRoomText } from '../../../i18n/admin/deleteRoom';
import type { Language } from '../../../i18n/languages';
import { errorMessage } from '../adminHelpers';

export type DeleteRoomDialogProps = {
  language: Language;
  room: AdminRoom;
  open: boolean;
  onClose: () => void;
  onDeleted: () => void;
};

export function useDeleteRoom({ language, room, onClose, onDeleted }: DeleteRoomDialogProps) {
  const text = deleteRoomText[language];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function close() {
    setError('');
    onClose();
  }

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await deleteRoom(room.id);
      onDeleted();
    } catch (failure) {
      setError(errorMessage(failure, text.actionError));
    } finally {
      setBusy(false);
    }
  }

  return {
    text,
    busy,
    error,
    close,
    confirm,
  };
}
