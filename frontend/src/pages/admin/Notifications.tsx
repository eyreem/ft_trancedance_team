import { useNavigate } from 'react-router';
import { useState } from 'react';
import { Button, EmptyState } from '../../components';
import { notificationsText, notificationTitles } from '../../i18n/admin/notifications';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout from './AdminLayout';
import { formatDate } from './adminHelpers';
import { apiRequest, useAdminData } from './adminApi';
import type { AdminNotification } from './adminData';

export default function Notifications() {
  const navigate = useNavigate();
  const { language, setLanguage } = useLanguage();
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

  return (
    <AdminLayout
      activePage="notifications"
      language={language}
      onLanguageChange={setLanguage}
      title={text.notifications}
      description={text.notificationsDescription}
      loading={api.loading}
      error={api.error}
      onRetry={api.reload}
      actionError={actionError}
      actions={
        <Button
          variant="outline-secondary"
          disabled={!unread.length || api.loading}
          loading={busy}
          onClick={() => markRead()}
        >
          {text.markAllRead}
        </Button>
      }
    >
      <div className="filter-tabs">
        <button
          type="button"
          className={filter === 'all' ? 'active' : ''}
          aria-pressed={filter === 'all'}
          onClick={() => setFilter('all')}
        >
          {text.all}
        </button>
        <button
          type="button"
          className={filter === 'unread' ? 'active' : ''}
          aria-pressed={filter === 'unread'}
          onClick={() => setFilter('unread')}
        >
          {text.unread} ({new Intl.NumberFormat(language).format(unread.length)})
        </button>
      </div>
      {visible.length === 0 ? (
        <EmptyState title={text.noNotifications} />
      ) : (
        <div className="d-grid gap-3">
          {visible.map((item) => (
            <article
              key={item.id}
              className={`notification-item ${!item.isRead ? 'is-unread' : ''}`}
            >
              <div className="d-flex justify-content-between align-items-start gap-3 flex-wrap">
                <div>
                  <h2 className="h6">
                    {!item.isRead && <span className="visually-hidden">{text.unread}: </span>}
                    {target(item) ? (
                      <button
                        type="button"
                        className="btn btn-link text-reset fw-semibold p-0"
                        disabled={busy}
                        onClick={() => open(item)}
                      >
                        {title(item)}
                      </button>
                    ) : (
                      title(item)
                    )}
                  </h2>
                  <p className="small text-secondary mb-1">{description(item)}</p>
                  <time className="small text-secondary" dateTime={item.createdAt}>
                    {formatDate(item.createdAt, language)}
                  </time>
                </div>
                <div className="d-flex gap-2">
                  {!item.isRead && (
                    <Button
                      variant="outline-secondary"
                      disabled={busy}
                      onClick={() => markRead(item.id)}
                    >
                      {text.markRead}
                    </Button>
                  )}
                  <Button
                    variant="outline-secondary"
                    disabled={busy}
                    onClick={() => remove(item.id)}
                  >
                    {text.delete}
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}
