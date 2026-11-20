import { useState } from 'react';
import { Button, EmptyState } from '../../components';
import { notificationsText } from '../../i18n/admin/notifications';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import { formatDate } from './adminHelpers';
import { previewNotifications } from './adminData';
import type { AdminNotification } from './adminData';

type NotificationsProps = PageProps & {
  notifications?: AdminNotification[];
  onMarkRead?: (id: string) => void | Promise<void>;
  onMarkAllRead?: () => void | Promise<void>;
};
const messages = {
  accountRequest: 'accountRequestMessage',
  roomUpdated: 'roomUpdatedMessage',
  roomDisabled: 'roomDisabledMessage',
  bookingCancelled: 'bookingCancelledMessage',
} as const;

export default function Notifications(properties: NotificationsProps = {})
{
  const {
    language: providedLanguage,
    onLanguageChange,
    notifications,
    onMarkRead,
    onMarkAllRead,
    ...page
  } = properties;

  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = notificationsText[language];
  // API M3: GET /notifications -> response.notifications; map title/message/isRead to the UI.
  let source = notifications;
  if (!source) source = previewNotifications;
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const unread = source.filter((item) => !item.read);
  let filtered = source;
  if (filter === 'unread') filtered = unread;

  const visible = [...filtered].sort((firstNotification, secondNotification) =>
    secondNotification.createdAt.localeCompare(firstNotification.createdAt),
  );

  async function markRead(id?: string)
  {
    if (busy) return;
    if (id && !onMarkRead) return;
    if (!id && !onMarkAllRead) return;
    setBusy(true);
    setActionError('');
    try {
      if (id) {
        // API M3: PATCH /notifications/:id/read.
        await onMarkRead?.(id);
      } else {
        // No bulk-read endpoint yet: use PATCH /notifications/:id/read for each unread ID.
        await onMarkAllRead?.();
      }
    } catch {
      setActionError(text.actionError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminLayout
      activePage="notifications"
      {...page}
      language={language}
      onLanguageChange={setLanguage}
      title={text.notifications}
      description={text.notificationsDescription}
      preview={page.preview ?? notifications === undefined}
      actionError={actionError}
      actions={
        <Button
          variant="outline-secondary"
          disabled={!onMarkAllRead || !unread.length || page.loading || Boolean(page.error)}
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
            <article key={item.id} className={`notification-item ${!item.read ? 'is-unread' : ''}`}>
              <div className="d-flex justify-content-between align-items-start gap-3 flex-wrap">
                <div>
                  <h2 className="h6">
                    {!item.read && <span className="visually-hidden">{text.unread}: </span>}
                    {text[item.type]}
                  </h2>
                  <p className="small text-secondary mb-1">
                    {text[messages[item.type]]} <bdi>{item.entity}</bdi>
                  </p>
                  <time className="small text-secondary" dateTime={item.createdAt}>
                    {formatDate(item.createdAt, language)}
                  </time>
                </div>
                {!item.read && onMarkRead && (
                  <Button
                    variant="outline-secondary"
                    disabled={busy}
                    onClick={() => markRead(item.id)}
                  >
                    {text.markRead}
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}
