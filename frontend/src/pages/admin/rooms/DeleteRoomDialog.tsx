import { ConfirmDialog } from '../../../components';
import { useState } from 'react';
import { deleteRoom, type AdminRoom } from '../../../api/admin/rooms';
import { deleteRoomText } from '../../../language/translations/admin/deleteRoom';
import type { Language } from '../../../language/languages';
import { errorCode, errorText } from '../adminHelpers';

type DeleteRoomDialogProps = {
  language: Language;
  room: AdminRoom;
  open: boolean;
  onClose: () => void;
  onDeleted: () => void;
};

export default function DeleteRoomDialog({ language, room, open, onClose, onDeleted }: DeleteRoomDialogProps) {
  const text = deleteRoomText[language];
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');

  function close() {
    setError('');
    onClose();
  }

  async function confirm() {
    if (isBusy) return;
    setIsBusy(true);
    setError('');
    try {
      await deleteRoom(room.id);
      onDeleted();
    } catch (failure) {
      setError(errorCode(failure, text.actionError));
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <ConfirmDialog
      open={open}
      title={text.deleteRoom}
      onCancel={close}
      onConfirm={confirm}
      busy={isBusy}
      error={errorText(error, language)}
      confirmLabel={text.deleteRoom}
      cancelLabel={text.cancel}
      closeLabel={text.close}
    >
      <p>
        <strong>
          <bdi>{room.name}</bdi>
        </strong>
      </p>
      <p>{text.deleteHint}</p>
    </ConfirmDialog>
  );
}
