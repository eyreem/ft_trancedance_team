import { useEffect, useId, useRef, type ReactNode } from 'react';
import Alert from './Alert';
import Button from './Button';

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  tone?: 'danger' | 'primary';
  onCancel: () => void;
  onConfirm: () => void;
  confirmLabel: string;
  cancelLabel: string;
  closeLabel: string;
  busy?: boolean;
  confirmDisabled?: boolean;
  error?: string;
  children?: ReactNode;
};

export default function ConfirmDialog(properties: ConfirmDialogProps) {
  const {
    open,
    title,
    tone = 'danger',
    onCancel,
    onConfirm,
    confirmLabel,
    cancelLabel,
    closeLabel,
    busy = false,
    confirmDisabled = false,
    error,
    children,
  } = properties;
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="bookit-modal"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
    >
      <div className="bookit-modal-body d-grid gap-3">
        <div className="d-flex align-items-start justify-content-between gap-3">
          <span className={`bookit-tile border-0 bg-${tone}-subtle text-${tone}-emphasis`}>
            <i className={tone === 'danger' ? 'bi bi-exclamation-triangle' : 'bi bi-shield-check'} aria-hidden="true" />
          </span>
          <button
            type="button"
            className="bookit-icon-button"
            title={closeLabel}
            aria-label={closeLabel}
            disabled={busy}
            onClick={onCancel}
          >
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        </div>
        <h2 id={titleId}>{title}</h2>
        <div className="bookit-modal-text text-body-secondary">{children}</div>
        {error && <Alert variant="danger" role="alert">{error}</Alert>}
        <div className="bookit-modal-actions d-flex flex-wrap justify-content-end gap-3 mt-2">
          <Button variant="outline-secondary" disabled={busy} onClick={onCancel}>{cancelLabel}</Button>
          <Button variant={tone} disabled={confirmDisabled} loading={busy} onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </dialog>
  );
}
