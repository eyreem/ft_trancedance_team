import { Alert, Button, EmptyState, Spinner } from '../../../components';
import { useEffect, useRef, useState } from 'react';
import { deleteNotification, markAllNotificationsRead, markNotificationRead, notificationsPath, type AdminNotification } from '../../../api/admin/notifications';
import { adminLayoutText } from '../../../i18n/admin/adminLayout';
import { notificationsText } from '../../../i18n/admin/notifications';
import { useAdminData } from '../useAdminData';
import type { Language } from '../../../i18n/languages';
import { notificationText } from '../../../i18n/notifications';
import { errorCode, formatDate, errorText } from '../adminHelpers';

function icon(item: AdminNotification) {
  const type = item.type;
  if (type === 'application.created') return 'person-plus';
  if (type.startsWith('booking.')) return 'calendar-event';
  if (type.startsWith('room-file.')) return 'paperclip';
  if (type.startsWith('room')) return 'door-closed';
  if (type.startsWith('api-key.')) return 'key';
  if (type.startsWith('account.') || type.startsWith('user.')) return 'person';
  return 'bell';
}

export default function Notifications({ language }: { language: Language }) {
  const text = notificationsText[language];
  const common = adminLayoutText[language];
  const notificationsApi = useAdminData<{ notifications: AdminNotification[] }>(notificationsPath);
  const notificationList = notificationsApi.data?.notifications ?? [];
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const visibleNotifications = notificationList.slice(0, isExpanded ? 10 : 4);
  const unread = notificationList.some((item) => !item.isRead);
  const locked = isBusy || notificationsApi.loading;

  function closePanel() {
    setIsMenuOpen(false);
    setIsExpanded(false);
  }

  useEffect(() => {
    if (!isMenuOpen) return;
    function outside(event: PointerEvent) {
      if (!panelRef.current?.contains(event.target as Node)) closePanel();
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        closePanel();
        buttonRef.current?.focus();
      }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [isMenuOpen]);

  async function markRead(id?: string) {
    if (locked) return;
    setIsBusy(true);
    setActionError('');
    try {
      if (id) await markNotificationRead(id);
      else await markAllNotificationsRead();
    } catch (error) {
      setActionError(errorCode(error, text.actionError));
    } finally {
      notificationsApi.reload();
      setIsBusy(false);
    }
  }

  async function deleteItem(id: string) {
    if (locked) return;
    setIsBusy(true);
    setActionError('');
    try {
      await deleteNotification(id);
    } catch (error) {
      setActionError(errorCode(error, text.actionError));
    } finally {
      notificationsApi.reload();
      setIsBusy(false);
    }
  }

  return (
    <div ref={panelRef} className="position-relative">
      <button
        ref={buttonRef}
        type="button"
        className="bookit-icon-button position-relative"
        aria-label={text.notifications}
        aria-expanded={isMenuOpen}
        aria-controls="admin-notifications-panel"
        onClick={() => (isMenuOpen ? closePanel() : setIsMenuOpen(true))}
      >
        <i className="bi bi-bell" aria-hidden="true" />
        {unread && <span className="position-absolute top-0 end-0 p-1 bg-danger rounded-circle" aria-hidden="true" />}
      </button>
      {isMenuOpen && (
        <section id="admin-notifications-panel" className="admin-notifications-panel border rounded-3 overflow-y-auto" aria-label={text.notifications}>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 p-3 border-bottom">
            <h2 className="fs-6 m-0">{text.notifications}</h2>
            <Button
              variant="link"
              className="btn-sm"
              disabled={!unread || locked}
              onClick={() => markRead()}
            >
              {text.markAllRead}
            </Button>
          </div>
          {actionError && (
            <Alert variant="danger" role="alert">
              {errorText(actionError, language)}
            </Alert>
          )}
          {notificationsApi.loading && !notificationsApi.data ? (
            <div className="p-3">
              <Spinner label={common.loading} />
            </div>
          ) : notificationsApi.error ? (
            <div className="p-3">
              <Alert variant="danger" role="alert">
                {errorText(notificationsApi.error, language)}
              </Alert>
              <Button variant="link" onClick={notificationsApi.reload}>
                {common.retry}
              </Button>
            </div>
          ) : visibleNotifications.length === 0 ? (
            <EmptyState icon="bell" title={text.noNotifications} />
          ) : (
            visibleNotifications.map((item) => {
              const content = notificationText(item, language);
              return (
                <article key={item.id} className={item.isRead ? 'd-flex gap-3 p-3 border-bottom text-break' : 'd-flex gap-3 p-3 border-bottom text-break bg-primary-subtle'}>
                  <i className={`bi bi-${icon(item)} text-primary`} aria-hidden="true" />
                  <div className="flex-grow-1">
                    <h3 className="fs-6 fw-bold mb-1">
                      {!item.isRead && <span className="visually-hidden">{text.unread}: </span>}
                      {content.title}
                    </h3>
                    <p className="small text-body-secondary mb-1">{content.message}</p>
                    <time className="small text-secondary" dateTime={item.createdAt}>
                      {formatDate(item.createdAt, language)}
                    </time>
                    <div className="d-flex justify-content-end gap-1">
                      {!item.isRead && (
                        <button
                          type="button"
                          className="bookit-icon-button"
                          title={text.markRead}
                          aria-label={text.markRead}
                          disabled={locked}
                          onClick={() => markRead(item.id)}
                        >
                          <i className="bi bi-check2" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        className="bookit-icon-button is-danger"
                        title={text.delete}
                        aria-label={text.delete}
                        disabled={locked}
                        onClick={() => deleteItem(item.id)}
                      >
                        <i className="bi bi-trash3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
          {!isExpanded && notificationList.length > 4 && (
            <div className="p-2 border-top">
              <Button variant="link" className="w-100" onClick={() => setIsExpanded(true)}>
                {text.showMore}
              </Button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
