import { useState } from 'react';
import { deleteRoomText } from '../../i18n/admin/deleteRoom';
import type { Language } from '../../i18n/languages';
import { apiErrorMessage } from '../../i18n/apiErrors';
import { apiRequest } from './adminApi';
import type { AdminRoom } from './adminData';
import ConfirmDialog from '../../components/ConfirmDialog';

type DeleteRoomDialogProps = {
  language: Language;
  room: AdminRoom;
  open: boolean;
  onClose: () => void;
  onDeleted: () => void;
};

/** Asks before deleting a room for good. */
export default function DeleteRoomDialog({ language, room, open, onClose, onDeleted }: DeleteRoomDialogProps) {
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
      await apiRequest(`rooms/${encodeURIComponent(room.id)}/permanent`, { method: 'DELETE' });
      onDeleted();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : text.actionError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ConfirmDialog
      open={open}
      title={text.deleteRoom}
      onCancel={close}
      onConfirm={confirm}
      busy={busy}
      error={apiErrorMessage(error, language) || error}
      confirmLabel={text.deleteRoom}
      cancelLabel={text.cancel}
      closeLabel={text.close}
    >
      <p><strong><bdi>{room.name}</bdi></strong></p>
      <p>{text.deleteHint}</p>
    </ConfirmDialog>
  );
}
