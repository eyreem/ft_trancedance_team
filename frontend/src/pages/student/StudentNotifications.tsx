import { useRef, useState } from 'react';
import { Alert, Button, Card, EmptyState, Spinner } from '../../components';
import { engagementText } from '../../i18n/studentEngagement';
import { useLanguage } from '../../i18n/useLanguage';
import StudentLayout from './StudentLayout';
import { formatInterval } from './bookingHelpers';
import { notificationRelativeTime } from './engagementHelpers';
import type {
  StudentNotification,
  StudentNotificationDestination,
  StudentPageProps,
} from './studentTypes';

type NotificationTab = 'all' | 'unread';

type StudentNotificationsProps = StudentPageProps & {
  notifications: StudentNotification[];
  clock: string;
  initialTab?: NotificationTab;
  onMarkRead?: (id: string) => void | Promise<void>;
  onMarkAllRead?: () => void | Promise<void>;
  onOpen?: (destination: StudentNotificationDestination) => void;
};

const icons = {
  generic: 'bell',
  bookingConfirmed: 'calendar-event',
  bookingRequested: 'hourglass-split',
  bookingRejected: 'calendar-x',
  bookingExpired: 'hourglass-bottom',
  bookingUnavailable: 'calendar-x',
  bookingCancelledByStudent: 'calendar-x',
  bookingCancelledLate: 'calendar-x',
  bookingCancelledByAdmin: 'calendar-x',
  bookingCancelledByRoomClosure: 'door-closed',
  accountAccessChanged: 'person-exclamation',
  accountApproved: 'check-lg',
} as const;

export default function StudentNotifications(properties: StudentNotificationsProps) {
  const {
    language: providedLanguage,
    onLanguageChange,
    onNavigate,
    unreadNotifications,
    notifications,
    clock,
    initialTab = 'all',
    onMarkRead,
    onMarkAllRead,
    onOpen,
    loading = false,
    error,
    onRetry,
  } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = engagementText[language];
  const [tab, setTab] = useState<NotificationTab>(initialTab);
  const updating = useRef(false);
  const [busy, setBusy] = useState<string | 'all' | null>(null);
  const [actionError, setActionError] = useState('');
  const unread = notifications.filter((item) => !item.read);
  const visible = (tab === 'unread' ? unread : notifications)
    .slice()
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt));

  async function markRead(notification?: StudentNotification, open = false) {
    if (updating.current || (notification ? !onMarkRead && !notification.read : !onMarkAllRead)) return;
    updating.current = true;
    setBusy(notification?.id ?? 'all');
    setActionError('');
    try {
      if (!notification) await onMarkAllRead?.();
      else if (!notification.read) await onMarkRead?.(notification.id);
      if (open && notification?.destination && validDestination(notification.destination)) onOpen?.(notification.destination);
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
          <div className="student-engagement-tabs" role="group" aria-label={text.notificationsTitle}>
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
                onOpen={onOpen ? () => void markRead(notification, true) : undefined}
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
  onOpen?: () => void;
}) {
  const { notification, language, clock, busy, onMarkRead, onOpen } = properties;
  const text = engagementText[language];
  const room = notification.room?.name[language];
  const title = notification.kind === 'generic' ? notification.title : text[notification.kind];
  const interval = notification.startsAt && notification.endsAt
    && Number.isFinite(Date.parse(notification.startsAt)) && Number.isFinite(Date.parse(notification.endsAt))
    ? formatInterval({
      startsAt: notification.startsAt, endsAt: notification.endsAt,
      localStart: notification.localStart, localEnd: notification.localEnd,
    }, language, true) : undefined;
  const timestamp = notificationRelativeTime(notification, clock, language, text);

  return (
    <article className={`student-notification-item ${notification.read ? '' : 'is-unread'}`}>
      <div className="student-notification-icon"><i className={`bi bi-${icons[notification.kind]}`} aria-hidden="true" /></div>
      <div className="student-notification-copy">
        <h2>{title}</h2>
        {room && <p>{room}</p>}
        {interval && <p><bdi>{interval}</bdi></p>}
        {(notification.kind === 'generic' ? notification.message : notification.reason) && (
          <p>{notification.kind === 'generic' ? notification.message : notification.reason}</p>
        )}
        <time dateTime={notification.createdAt}>{timestamp}</time>
      </div>
      <div className="student-notification-actions">
        {!notification.read && onMarkRead && (
          <Button variant="link" disabled={busy} onClick={onMarkRead}>
            {text.markRead}
          </Button>
        )}
        {onOpen && notification.destination && validDestination(notification.destination) && (
          <Button variant="link" disabled={busy} onClick={onOpen}>{text.openNotification}</Button>
        )}
      </div>
    </article>
  );
}

function validDestination(destination: StudentNotificationDestination) {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  switch (destination.type) {
    case 'room': return uuid.test(destination.roomId);
    case 'booking': return uuid.test(destination.bookingId);
    case 'rooms':
    case 'bookings': return true;
    default: return false;
  }
}
