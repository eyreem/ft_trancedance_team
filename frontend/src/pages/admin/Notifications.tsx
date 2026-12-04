import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Alert, Button, EmptyState, Spinner } from '../../components';
import { adminLayoutText } from '../../i18n/admin/adminLayout';
import { notificationsText, notificationTitles } from '../../i18n/admin/notifications';
import { apiErrorMessage } from '../../i18n/apiErrors';
import type { Language } from '../../i18n/languages';
import { apiRequest, useAdminData } from './adminApi';
import type { AdminNotification } from './adminData';
import { formatDate } from './adminHelpers';

function icon(item: AdminNotification) {
  const type = item.type ?? '';
  if (type === 'application.created') return 'person-plus';
  if (type.startsWith('booking.')) return 'calendar-event';
  if (type.startsWith('room-file.')) return 'paperclip';
  if (type.startsWith('room')) return 'door-closed';
  if (type.startsWith('api-key.')) return 'key';
  if (type.startsWith('account.') || type.startsWith('user.')) return 'person';
  return 'bell';
}

export default function Notifications({ language }: { language: Language }) {
  const navigate = useNavigate();
  const text = notificationsText[language];
  const common = adminLayoutText[language];
  const api = useAdminData<{ notifications: AdminNotification[] }>('notifications?page=1&pageSize=10');
  const source = api.data?.notifications ?? [];
  const [menuOpen, setMenuOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const visible = source.slice(0, expanded ? 10 : 4);
  const unread = source.some((item) => !item.isRead);
  const locked = busy || api.loading;

  function close() {
    setMenuOpen(false);
    setExpanded(false);
  }

  useEffect(() => {
    if (!menuOpen) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) close();
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        close();
        trigger.current?.focus();
      }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [menuOpen]);

  async function markRead(id?: string) {
    if (locked) return;
    setBusy(true);
    setActionError('');
    try {
      await apiRequest(id ? `notifications/${id}/read` : 'notifications/read-all', { method: 'PATCH' });
    } catch (error) {
      setActionError(error instanceof Error ? error.message : text.actionError);
    } finally {
      api.reload();
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (locked) return;
    setBusy(true);
    setActionError('');
    try {
      await apiRequest(`notifications/${id}`, { method: 'DELETE' });
    } catch (error) {
      setActionError(error instanceof Error ? error.message : text.actionError);
    } finally {
      api.reload();
      setBusy(false);
    }
  }

  function target(item: AdminNotification) {
    if (item.type === 'user.deleted') return '/admin/users';
    if (item.type === 'application.created') return '/admin/users?status=pending';
    if (item.targetType === 'user' && item.targetId) return `/admin/users/${item.targetId}/edit`;
    if (item.targetType === 'booking')
      return item.targetId ? `/admin/reservations?bookingId=${encodeURIComponent(item.targetId)}` : '/admin/reservations';
    if (item.targetType === 'room') {
      if (!item.targetId) return '/admin/rooms';
      return `/admin/rooms/${item.targetId}/${item.type?.startsWith('room-file.') ? 'files' : 'edit'}`;
    }
    if (item.targetType === 'api-key') return '/admin/apiAccess';
    return '';
  }

  function title(item: AdminNotification) {
    const type = item.type?.replace(/^user\./, 'account.');
    return type ? notificationTitles[language][type] || item.title : item.title;
  }

  function description(item: AdminNotification) {
    if (!item.type) return item.message;
    const data = item.data;
    const details = [data?.userName, data?.roomName, data?.fileName, data?.keyName]
      .filter(Boolean)
      .join(' · ');
    const reason = data?.reason ? notificationTitles[language][data.reason] : '';
    const total = data?.count ?? data?.cancelledCount ?? data?.rejectedRequests;
    const count = total === undefined ? '' : text.count.replace('{count}', new Intl.NumberFormat(language).format(total));
    return [details, reason, count].filter(Boolean).join(' · ') || item.message;
  }

  async function openNotification(item: AdminNotification) {
    const path = target(item);
    if (locked || !path) return;
    setBusy(true);
    setActionError('');
    try {
      if (!item.isRead) await apiRequest(`notifications/${item.id}/read`, { method: 'PATCH' });
      close();
      navigate(path);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : text.actionError);
    } finally {
      api.reload();
      setBusy(false);
    }
  }

  return (
    <div ref={root} className="admin-notifications">
      <button
        ref={trigger}
        type="button"
        className="bookit-icon-button position-relative"
        aria-label={text.notifications}
        aria-expanded={menuOpen}
        aria-controls="admin-notifications-panel"
        onClick={() => menuOpen ? close() : setMenuOpen(true)}
      >
        <i className="bi bi-bell" aria-hidden="true" />
        {unread && <span className="position-absolute top-0 end-0 p-1 bg-danger rounded-circle" aria-hidden="true" />}
      </button>
      {menuOpen && (
        <section id="admin-notifications-panel" className="admin-notifications-panel" aria-label={text.notifications}>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 p-3 border-bottom">
            <h2 className="fs-6 m-0">{text.notifications}</h2>
            <Button variant="link" className="btn-sm" disabled={!unread || locked} onClick={() => markRead()}>
              {text.markAllRead}
            </Button>
          </div>
          {actionError && <Alert variant="danger" role="alert">{apiErrorMessage(actionError, language) || actionError}</Alert>}
          {api.loading && !api.data ? (
            <div className="p-3"><Spinner label={common.loading} /></div>
          ) : api.error ? (
            <div className="p-3">
              <Alert variant="danger" role="alert">{apiErrorMessage(api.error, language) || api.error}</Alert>
              <Button variant="link" onClick={api.reload}>{common.retry}</Button>
            </div>
          ) : visible.length === 0 ? (
            <EmptyState icon="bell" title={text.noNotifications} />
          ) : visible.map((item) => (
            <article key={item.id} className={item.isRead ? 'admin-note' : 'admin-note is-unread'}>
              <i className={`bi bi-${icon(item)} text-primary`} aria-hidden="true" />
              <div className="admin-note-content">
                <h3>
                  {!item.isRead && <span className="visually-hidden">{text.unread}: </span>}
                  {target(item) ? (
                    <button type="button" className="admin-note-link" disabled={locked} onClick={() => openNotification(item)}>{title(item)}</button>
                  ) : title(item)}
                </h3>
                <p>{description(item)}</p>
                <time className="small text-secondary" dateTime={item.createdAt}>{formatDate(item.createdAt, language)}</time>
                <div className="d-flex justify-content-end gap-1">
                  {!item.isRead && (
                    <button type="button" className="bookit-icon-button" title={text.markRead} aria-label={text.markRead} disabled={locked} onClick={() => markRead(item.id)}>
                      <i className="bi bi-check2" aria-hidden="true" />
                    </button>
                  )}
                  <button type="button" className="bookit-icon-button is-danger" title={text.delete} aria-label={text.delete} disabled={locked} onClick={() => remove(item.id)}>
                    <i className="bi bi-trash3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
          {!expanded && source.length > 4 && (
            <div className="p-2 border-top">
              <Button variant="link" className="w-100" onClick={() => setExpanded(true)}>{text.showMore}</Button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
