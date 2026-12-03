import { useEffect, useId, useRef, type ReactNode } from 'react';

type SheetProps = {
  open: boolean;
  title: string;
  closeLabel: string;
  busy?: boolean;
  onClose: () => void;
  children: ReactNode;
};

/** Details opened over a list: a bottom sheet on phones, a centred dialog on tablets. */
export default function Sheet({ open, title, closeLabel, busy = false, onClose, children }: SheetProps) {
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
        if (!busy) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div className="admin-dialog-body">
        <div className="admin-dialog-head">
          <h2 id={titleId}>{title}</h2>
          <button
            type="button"
            className="admin-icon-button"
            title={closeLabel}
            aria-label={closeLabel}
            disabled={busy}
            onClick={onClose}
          >
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
