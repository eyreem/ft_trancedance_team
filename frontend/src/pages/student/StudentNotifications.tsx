import { useRef, useState } from 'react';
import { Alert, Button, Card, EmptyState, Spinner } from '../../components';
import { engagementText } from '../../i18n/studentEngagement';
import { useLanguage } from '../../i18n/useLanguage';
import StudentLayout from './StudentLayout';
import { notificationText } from '../../i18n/notifications';
import { notificationRelativeTime } from './engagementHelpers';
import type {
  StudentNotification,
  StudentPageProps,
} from './studentTypes';

type NotificationTab = 'all' | 'unread';

type StudentNotificationsProps = StudentPageProps & {
  notifications: StudentNotification[];
  clock: string;
  onMarkRead?: (id: string) => void | Promise<void>;
  onMarkAllRead?: () => void | Promise<void>;
};

export default function StudentNotifications(properties: StudentNotificationsProps) {
  const {
    language: providedLanguage,
    onLanguageChange,
    onNavigate,
    unreadNotifications,
    notifications,
    clock,
    onMarkRead,
    onMarkAllRead,
    loading = false,
    error,
    onRetry,
  } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = engagementText[language];
  const [tab, setTab] = useState<NotificationTab>('all');
  const updating = useRef(false);
  const [busy, setBusy] = useState<string | 'all' | null>(null);
  const [actionError, setActionError] = useState('');
  const unread = notifications.filter((item) => !item.isRead);
  const visible = tab === 'unread' ? unread : notifications;

  async function markRead(notification?: StudentNotification) {
    if (updating.current || (notification ? !onMarkRead && !notification.isRead : !onMarkAllRead)) return;
    updating.current = true;
    setBusy(notification?.id ?? 'all');
    setActionError('');
    try {
      if (!notification) await onMarkAllRead?.();
      else if (!notification.isRead) await onMarkRead?.(notification.id);
    } catch {
      setActionError(text.liveNotificationActionError);
    } finally {
      updating.current = false;
      setBusy(null);
    }
  }

  return (
    <StudentLayout
      activePage="notifications"
      language={language}
      onLanguageChange={setLanguage}
      onNavigate={onNavigate}
      unreadNotifications={unreadNotifications ?? unread.length}
    >
      <section className="student-notifications" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
        <header className="student-page-header">
          <h1>{text.notificationsTitle}</h1>
          <p>{text.notificationsSubtitle}</p>
        </header>
        {actionError && <Alert variant="danger" role="alert">{actionError}</Alert>}
        <div className="student-notification-toolbar">
          <div className="student-engagement-tabs bookit-tabs" role="group" aria-label={text.notificationsTitle}>
            <button type="button" aria-pressed={tab === 'all'} onClick={() => setTab('all')}>
              {text.all} ({notifications.length})
            </button>
            <button type="button" aria-pressed={tab === 'unread'} onClick={() => setTab('unread')}>
              {text.unread} ({unread.length})
            </button>
          </div>
          <Button
            variant="outline-secondary"
            loading={busy === 'all'}
            disabled={Boolean(busy) || !unread.length || !onMarkAllRead || loading || Boolean(error)}
            onClick={() => void markRead()}
          >
            {text.markAllRead}
          </Button>
        </div>

        {loading ? (
          <Card><Spinner label={text.liveLoadingNotifications} /></Card>
        ) : error ? (
          <Alert variant="danger" role="alert">
            <strong>{text.notificationsError}</strong>
            <p>{error}</p>
            {onRetry && <Button onClick={onRetry}>{text.retry}</Button>}
          </Alert>
        ) : visible.length === 0 ? (
          <Card>
            <EmptyState
              title={tab === 'unread' ? text.noUnread : text.noNotifications}
              description={tab === 'unread' ? text.noUnreadHint : text.noNotificationsHint}
            />
          </Card>
        ) : (
          <div className="student-notification-list">
            {visible.map((notification) => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                language={language}
                clock={clock}
                busy={Boolean(busy)}
                onMarkRead={onMarkRead ? () => void markRead(notification) : undefined}
              />
            ))}
          </div>
        )}
      </section>
    </StudentLayout>
  );
}

function NotificationItem(properties: {
  notification: StudentNotification;
  language: keyof typeof engagementText;
  clock: string;
  busy: boolean;
  onMarkRead?: () => void;
}) {
  const { notification, language, clock, busy, onMarkRead } = properties;
  const text = engagementText[language];
  const { title, message } = notificationText(notification, language);
  const icon = notification.type.startsWith('booking.') ? 'calendar-event'
    : notification.type.startsWith('room') ? 'door-closed' : 'bell';
  const timestamp = notificationRelativeTime(notification, clock, language, text);

  return (
    <article className={`student-notification-item ${notification.isRead ? '' : 'is-unread'}`}>
      <div className="student-notification-icon"><i className={`bi bi-${icon}`} aria-hidden="true" /></div>
      <div className="student-notification-copy">
        <h2>{title}</h2>
        {message && <p>{message}</p>}
        <time dateTime={notification.createdAt}>{timestamp}</time>
      </div>
      <div className="student-notification-actions">
        {!notification.isRead && onMarkRead && (
          <Button variant="link" disabled={busy} onClick={onMarkRead}>
            {text.markRead}
          </Button>
        )}
      </div>
    </article>
  );
}
