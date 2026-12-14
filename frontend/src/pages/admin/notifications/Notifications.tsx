import { Alert, Button, EmptyState, Spinner } from '../../../components/index';
import { useEffect, useRef, useState } from 'react';
import { markAllNotificationsRead, notificationsPath, type AdminNotification } from '../../../api/admin/notifications';
import { adminLayoutText } from '../../../language/translations/admin/adminLayout';
import { notificationsText } from '../../../language/translations/admin/notifications';
import { useAdminData } from '../useAdminData';
import type { Language } from '../../../language/languages';
import { notificationText } from '../../../language/translations/notifications';
import { errorCode, formatDate, errorText } from '../adminHelpers';

export default function Notifications({ language }: { language: Language }) {
  const text = notificationsText[language];
  const common = adminLayoutText[language];
  const notificationsApi = useAdminData<{ notifications: AdminNotification[] }>(notificationsPath);
  const notificationList = notificationsApi.data?.notifications ?? [];
  const unread = notificationList.some((item) => !item.isRead);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [actionError, setActionError] = useState('');
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function closeOnClickOutside(event: PointerEvent) {
      if (!boxRef.current?.contains(event.target as Node)) setIsMenuOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setIsMenuOpen(false);
    }
    document.addEventListener('pointerdown', closeOnClickOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnClickOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  async function readAll() {
    setActionError('');
    try {
      await markAllNotificationsRead();
    } catch (error) {
      setActionError(errorCode(error, text.actionError));
    }
    notificationsApi.reload();
  }

  function showOneNotification(item: AdminNotification) {
    const content = notificationText(item, language);
    const color = item.isRead ? '' : 'bg-primary-subtle';
    return (
      <article key={item.id} className={`px-3 py-2 border-bottom text-break ${color}`}>
        <h3 className="small fw-bold mb-0">{content.title}</h3>
        <p className="small text-body-secondary mb-0">{content.message}</p>
        <time className="small text-secondary" dateTime={item.createdAt}>
          {formatDate(item.createdAt, language)}
        </time>
      </article>
    );
  }

  function showList() {
    if (notificationsApi.loading && !notificationsApi.data) return <Spinner label={common.loading} />;
    if (notificationsApi.error) return <Alert variant="danger" role="alert">{errorText(notificationsApi.error, language)}</Alert>;
    if (notificationList.length === 0) return <EmptyState icon="bell" title={text.noNotifications} />;
    return notificationList.map((item) => showOneNotification(item));
  }

  function showMenu() {
    return (
      <section className="admin-notifications-panel border rounded-3 overflow-y-auto" aria-label={text.notifications}>
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 px-3 py-2 border-bottom">
          <Button variant="link" className="btn-sm p-0" disabled={!unread} onClick={readAll}>
            {text.markAllRead}
          </Button>
          <button type="button" className="bookit-icon-button" title={common.closeMenu} aria-label={common.closeMenu} onClick={() => setIsMenuOpen(false)}>
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        </div>
        {actionError && <Alert variant="danger" role="alert">{errorText(actionError, language)}</Alert>}
        {showList()}
      </section>
    );
  }

  return (
    <div ref={boxRef} className="position-relative">
      <button type="button" className="bookit-icon-button position-relative" aria-label={text.notifications} aria-expanded={isMenuOpen} onClick={() => setIsMenuOpen(!isMenuOpen)}>
        <i className="bi bi-bell" aria-hidden="true" />
        {unread && <span className="position-absolute top-0 end-0 p-1 bg-danger rounded-circle" aria-hidden="true" />}
      </button>
      {isMenuOpen && showMenu()}
    </div>
  );
}
