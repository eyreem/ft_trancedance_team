import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Alert, Button } from '../../../components';
import { apiErrorMessage } from '../../../i18n/apiErrors';
import type { Language } from '../../../i18n/languages';

type DialogProps = {
  language: Language;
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

/** Asks before a change that is hard to undo. A bottom sheet on phones. */
export default function Dialog(properties: DialogProps) {
  const {
    language,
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
      className="admin-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
    >
      <div className="admin-dialog-body">
        <div className="admin-dialog-head">
          <span className={`admin-tile is-${tone}`}>
            <i className={tone === 'danger' ? 'bi bi-exclamation-triangle' : 'bi bi-shield-check'} aria-hidden="true" />
          </span>
          <button
            type="button"
            className="admin-icon-button"
            title={closeLabel}
            aria-label={closeLabel}
            disabled={busy}
            onClick={onCancel}
          >
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        </div>
        <h2 id={titleId}>{title}</h2>
        <div className="admin-dialog-text">{children}</div>
        {error && <Alert variant="danger" role="alert">{apiErrorMessage(error, language) || error}</Alert>}
        <div className="admin-dialog-actions">
          <Button variant="outline-secondary" disabled={busy} onClick={onCancel}>{cancelLabel}</Button>
          <Button variant={tone} disabled={confirmDisabled} loading={busy} onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </dialog>
  );
}
