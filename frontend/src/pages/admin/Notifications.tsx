import { useState } from 'react';
import { Button, EmptyState } from '../../components';
import { notificationsText } from '../../i18n/admin/notifications';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import { formatDate } from './adminHelpers';
import { apiRequest, useAdminData } from './adminApi';
import type { AdminNotification } from './adminData';

type NotificationsProps = PageProps & { notifications?: AdminNotification[] };

export default function Notifications({
  notifications,
  language: providedLanguage,
  onLanguageChange,
  ...page
}: NotificationsProps = {}) {
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = notificationsText[language];
  const api = useAdminData<{ notifications: AdminNotification[] }>(
    notifications === undefined ? 'notifications' : '',
  );
  const source = notifications ?? api.data?.notifications ?? [];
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
      const ids = id ? [id] : unread.map((item) => item.id);
      await Promise.all(
        ids.map((id) => apiRequest(`notifications/${id}/read`, { method: 'PATCH' })),
      );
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

  return (
    <AdminLayout
      {...page}
      activePage="notifications"
      language={language}
      onLanguageChange={setLanguage}
      title={text.notifications}
      description={text.notificationsDescription}
      preview={false}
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
                    {!item.isRead && (
                      <span className="visually-hidden">{text.unread}: </span>
                    )}
                    {item.title}
                  </h2>
                  <p className="small text-secondary mb-1">{item.message}</p>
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
