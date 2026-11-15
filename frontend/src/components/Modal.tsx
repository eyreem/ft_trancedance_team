import { useEffect, useId, useRef, type ReactNode } from 'react';
import Button from './Button';

type ModalProps = {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  closeLabel?: string;
  busy?: boolean;
};

export default function Modal(properties: ModalProps) {
  const {
    open,
    title,
    children,
    onClose,
    footer,
    closeLabel = 'Close dialog',
    busy = false,
  } = properties;

  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    ref.current?.setAttribute('closedby', busy ? 'none' : 'closerequest');
  }, [busy]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) {
      return;
    }
    if (open && !dialog.open) {
      dialog.showModal();
    }
    if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function requestClose() {
    if (!busy) {
      onClose();
    }
  }

  return (
    <dialog
      ref={ref}
      className="bookit-modal"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      onClose={(event) => {
        if (open && !event.currentTarget.open) {
          onClose();
        }
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) {
          return;
        }
        const bounds = event.currentTarget.getBoundingClientRect();
        const outside =
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom;
        if (outside) {
          requestClose();
        }
      }}
    >
      <div className="d-flex align-items-start justify-content-between gap-3 mb-3">
        <h2 id={titleId}>{title}</h2>
        <Button
          variant="secondary"
          className="modal-close"
          aria-label={closeLabel}
          disabled={busy}
          onClick={requestClose}
        >
          <span aria-hidden="true">×</span>
        </Button>
      </div>
      <div>{children}</div>
      {footer && <div className="d-flex flex-wrap justify-content-end gap-2 mt-4">{footer}</div>}
    </dialog>
  );
}
