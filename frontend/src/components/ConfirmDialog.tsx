import { useEffect, useId, useRef, type ReactNode } from 'react';
import Button from './Button';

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
    closeLabel = 'Close dialog',
  } = properties;
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) {
      return;
    }
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="bookit-modal"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) {
          onCancel();
        }
      }}
    >
      <div className="d-flex align-items-start justify-content-between gap-3 mb-3">
        <h2 id={titleId}>{title}</h2>
        <Button
          variant="outline-secondary"
          className="modal-close"
          title={closeLabel}
          aria-label={closeLabel}
          disabled={busy}
          onClick={onCancel}
        >
          ×
        </Button>
      </div>
      <div>{children}</div>
      <div className="d-flex flex-wrap justify-content-end gap-2 mt-4">
        <Button variant="outline-secondary" disabled={busy} onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button variant="danger" disabled={confirmDisabled} loading={busy} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
