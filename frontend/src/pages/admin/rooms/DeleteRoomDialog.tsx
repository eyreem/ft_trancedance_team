import { ConfirmDialog } from '../../../components';
import { apiErrorMessage } from '../../../i18n/apiErrors';
import { useDeleteRoom, type DeleteRoomDialogProps } from './useDeleteRoom';

/** Asks before deleting a room for good. */
export default function DeleteRoomDialog({ language, room, open, onClose, onDeleted }: DeleteRoomDialogProps) {
  const dialog = useDeleteRoom({ language, room, open, onClose, onDeleted });
  const { text } = dialog;

  return (
    <ConfirmDialog
      open={open}
      title={text.deleteRoom}
      onCancel={dialog.close}
      onConfirm={dialog.confirm}
      busy={dialog.busy}
      error={apiErrorMessage(dialog.error, language) || dialog.error}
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
