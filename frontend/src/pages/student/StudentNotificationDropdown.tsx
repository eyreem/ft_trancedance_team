import { useEffect, useId, useRef, useState } from 'react';
import type { ApiNotification } from '../../api/student';
import { campusTimezone } from '../../campusTime';
import { Alert, Button, EmptyState, Spinner } from '../../components';
import { apiErrorText } from '../../language/translations/apiErrors';
import { locales, type Language } from '../../language/languages';
import { notificationText, studentNotificationLabels } from '../../language/translations/notifications';
import { studentText } from '../../language/translations/student';

type Props = {
  language: Language;
  items?: ApiNotification[];
  loading: boolean;
  connected: boolean;
  error?: Error;
  onRetry: () => void;
  onRead: (id?: string) => Promise<void>;
};

export default function StudentNotificationDropdown({ language, items, loading, connected, error, onRetry, onRead }: Props) {
  const text = studentNotificationLabels[language];
  const unread = items?.some((item) => !item.isRead);
  const panelId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(false);
  const updating = busy || loading;

  function close() {
    setOpen(false);
    bellRef.current?.focus();
  }

  function toggle() {
    if (open) {
      close();
      return;
    }
    if (!connected && !loading && items) onRetry();
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus({ preventScroll: true });

    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !boxRef.current?.contains(event.target)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault();
        close();
      }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  async function read(button: HTMLButtonElement, id?: string) {
    if (updating || !unread) return;
    setActionError(false);
    setBusy(true);
    try {
      await onRead(id);
      if (document.activeElement === button) {
        const target = button.closest('article') ?? panelRef.current;
        target?.focus({ preventScroll: true });
      }
    } catch {
      setActionError(true);
    } finally {
      setBusy(false);
    }
  }

  function history() {
    if (error) return (
      <div className="m-2">
        <Alert variant="danger" role="alert">
          <p className="mb-1">{apiErrorText(error, language)}</p>
          <Button variant="outline-danger" className="btn-sm" onClick={() => {
            panelRef.current?.focus();
            onRetry();
          }}>{studentText[language].retry}</Button>
        </Alert>
      </div>
    );
    if (!items && loading) return <div className="p-3"><Spinner label={text.loading} /></div>;
    if (!items?.length) return <EmptyState icon="bell" title={text.empty} />;

    const date = new Intl.DateTimeFormat(locales[language], {
      timeZone: campusTimezone, day: 'numeric', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });
    return items.map((item) => {
      const { title, message } = notificationText(item, language);
      return (
        <article key={item.id} className={`px-3 py-2 border-bottom text-break ${item.isRead ? '' : 'bg-primary-subtle'}`} tabIndex={-1}>
          <h3 className="small fw-bold mb-0">{title}</h3>
          {message && <p className="small text-body-secondary mb-0">{message}</p>}
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-1">
            <time className="small text-secondary" dateTime={item.createdAt}>{date.format(new Date(item.createdAt))}</time>
            {!item.isRead && (
              <Button variant="link" className="btn-sm p-0" aria-disabled={updating}
                aria-label={`${text.markRead}: ${title}`} onClick={(event) => void read(event.currentTarget, item.id)}>
                {text.markRead}
              </Button>
            )}
          </div>
        </article>
      );
    });
  }

  return (
    <div ref={boxRef} className="student-notifications" onBlur={(event) => {
      if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <button ref={bellRef} type="button" className="bookit-icon-button position-relative"
        aria-label={unread ? text.unread : text.title} aria-expanded={open}
        aria-controls={open ? panelId : undefined} onClick={toggle}>
        <i className="bi bi-bell" aria-hidden="true" />
        {unread && <span className="student-notifications-unread p-1 bg-danger rounded-circle" aria-hidden="true" />}
      </button>
      {open && (
        <section ref={panelRef} id={panelId} className="student-notifications-panel border rounded-3 overflow-y-auto"
          tabIndex={0} aria-label={text.title}>
          <div className="student-notifications-toolbar d-flex justify-content-between align-items-center gap-2 px-3 py-2 border-bottom">
            <Button variant="link" className="btn-sm p-0" disabled={!unread} aria-disabled={updating || !unread}
              onClick={(event) => void read(event.currentTarget)}>
              {text.markAllRead}
            </Button>
            <button type="button" className="bookit-icon-button" title={text.close} aria-label={text.close} onClick={close}>
              <i className="bi bi-x-lg" aria-hidden="true" />
            </button>
          </div>
          {actionError && <div className="m-2"><Alert variant="danger" role="alert">{text.actionError}</Alert></div>}
          {history()}
        </section>
      )}
    </div>
  );
}
