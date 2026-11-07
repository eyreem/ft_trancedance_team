import type { ReactNode } from 'react';
import Button from './Button';
import Modal from './Modal';

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  children: ReactNode;
  onCancel: () => void;
  onConfirm: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  confirmDisabled?: boolean;
  closeLabel?: string;
};

export default function ConfirmDialog(properties: ConfirmDialogProps) {
  const {
    open,
    title,
    children,
    onCancel,
    onConfirm,
    confirmLabel = 'Confirm',
    cancelLabel = 'Go back',
    busy = false,
    confirmDisabled = false,
    closeLabel,
  } = properties;

  return (
    <Modal
      open={open}
      title={title}
      closeLabel={closeLabel}
      busy={busy}
      onClose={onCancel}
      footer={
        <>
          <Button variant="secondary" disabled={busy} onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button variant="danger" disabled={confirmDisabled} loading={busy} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Modal>
  );
}
