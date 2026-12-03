import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../components';
import { notificationsText, notificationTitles } from '../../i18n/admin/notifications';
import { locales } from '../../i18n/languages';
import { apiRequest, useAdminData } from './adminApi';
import type { AdminNotification } from './adminData';
import { dateKey, formatDay, formatTime } from './adminHelpers';
import AdminLayout, { type PageProps } from './AdminLayout';
import Empty from './ui/Empty';
import Panel from './ui/Panel';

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

export default function Notifications({ language }: PageProps) {
  const navigate = useNavigate();
  const text = notificationsText[language];
  const api = useAdminData<{ notifications: AdminNotification[] }>('notifications');
  const source = api.data?.notifications ?? [];
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const unread = source.filter((item) => !item.isRead);
  const visible = [...(filter === 'unread' ? unread : source)].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );

  async function markRead(id?: string) {
    if (busy) return;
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
    if (busy) return;
    setBusy(true);
    setActionError('');
    try {
      await apiRequest(`notifications/${id}`, { method: 'DELETE' });
      api.reload();

    } catch (error) {
      setActionError(error instanceof Error ? error.message : text.actionError);
    } finally {
      setBusy(false);
    }
  }

  function target(item: AdminNotification) {
    if (item.type === 'user.deleted') return '/admin/users';
    if (item.type === 'application.created') return '/admin/applications';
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

  async function open(item: AdminNotification) {
    const path = target(item);
    if (busy || !path) return;
    setBusy(true);
    setActionError('');
    try {
      if (!item.isRead) await apiRequest(`notifications/${item.id}/read`, { method: 'PATCH' });
      navigate(path);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : text.actionError);
    } finally {
      api.reload();
      setBusy(false);
    }
  }

  /* The list is already newest first, so each campus day is one run of items. */
  const days: { key: string; items: AdminNotification[] }[] = [];
  for (const item of visible) {
    const key = dateKey(item.createdAt);
    const last = days.at(-1);
    if (last?.key === key) last.items.push(item);
    else days.push({ key, items: [item] });
  }
  const locked = busy || api.loading;
  const number = new Intl.NumberFormat(locales[language]);

  return (
    <AdminLayout
      language={language}
      activePage="notifications"
      title={text.notifications}
      description={text.notificationsDescription}
      loading={api.loading && !api.data}
      error={api.error}
      onRetry={api.reload}
      actionError={actionError}
      actions={
        <Button
          variant="outline-secondary"
          disabled={!unread.length || locked}
          onClick={() => markRead()}
        >
          <i className="bi bi-check2-all" aria-hidden="true" />
          {text.markAllRead}
        </Button>
      }
    >
      <div className="admin-segmented" role="group" aria-label={text.notifications}>
        <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
          {text.all}
        </button>
        <button type="button" aria-pressed={filter === 'unread'} onClick={() => setFilter('unread')}>
          {text.unread}
          <span className="admin-segmented-count">{number.format(unread.length)}</span>
        </button>
      </div>
      {visible.length === 0 && (
        <Panel>
          <Empty icon="bell" title={text.noNotifications} />
        </Panel>
      )}
      {days.map((day) => (
        <section key={day.key} className="admin-day">
          <h2><time dateTime={day.key}>{formatDay(`${day.key}T12:00:00Z`, language)}</time></h2>
          <div className="admin-panel is-flush">
            {day.items.map((item) => (
              <article key={item.id} className={item.isRead ? 'admin-note' : 'admin-note is-unread'}>
                <span className="admin-tile"><i className={`bi bi-${icon(item)}`} aria-hidden="true" /></span>
                <div className="admin-note-text">
                  <h3>
                    {!item.isRead && <span className="visually-hidden">{text.unread}: </span>}
                    {target(item) ? (
                      <button type="button" className="admin-note-link" disabled={locked} onClick={() => open(item)}>
                        {title(item)}
                      </button>
                    ) : (
                      title(item)
                    )}
                  </h3>
                  <p>{description(item)}</p>
                </div>
                <time dateTime={item.createdAt} dir="ltr">{formatTime(item.createdAt, language)}</time>
                <div className="admin-note-actions">
                  {!item.isRead && (
                    <button
                      type="button"
                      className="admin-icon-button"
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
                    className="admin-icon-button is-danger"
                    title={text.delete}
                    aria-label={text.delete}
                    disabled={locked}
                    onClick={() => remove(item.id)}
                  >
                    <i className="bi bi-trash3" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </AdminLayout>
  );
}
