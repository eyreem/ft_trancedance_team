import { useState } from 'react';
import { Alert, Button, Card, EmptyState, Spinner } from '../../components';
import { engagementText } from '../../i18n/studentEngagement';
import { useLanguage } from '../../i18n/useLanguage';
import StudentLayout from './StudentLayout';
import { bookingHour, formatBookingDate } from './bookingHelpers';
import { notificationRelativeTime } from './engagementHelpers';
import { previewClock, previewStudentNotifications } from './studentData';
import type {
  StudentNotification,
  StudentNotificationDestination,
  StudentPageProps,
} from './studentTypes';

type NotificationTab = 'all' | 'unread';

type StudentNotificationsProps = StudentPageProps & {
  notifications?: StudentNotification[];
  clock?: string;
  initialTab?: NotificationTab;
  onMarkRead?: (id: string) => void | Promise<void>;
  onMarkAllRead?: () => void | Promise<void>;
  onOpen?: (destination: StudentNotificationDestination) => void;
};

const icons = {
  generic: 'bell',
  bookingConfirmed: 'calendar-event',
  roomUpdated: 'door-closed',
  bookingCancelled: 'bell',
  accountApproved: 'check-lg',
} as const;

export default function StudentNotifications(properties: StudentNotificationsProps = {}) {
  const {
    language: providedLanguage,
    onLanguageChange,
    onNavigate,
    unreadNotifications,
    notifications = previewStudentNotifications,
    clock = previewClock,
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
  const [busy, setBusy] = useState<string | 'all' | null>(null);
  const [actionError, setActionError] = useState('');
  const unread = notifications.filter((item) => !item.read);
  const visible = (tab === 'unread' ? unread : notifications)
    .slice()
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt));

  async function markRead(id?: string) {
    if (busy || (id ? !onMarkRead : !onMarkAllRead)) return;
    setBusy(id ?? 'all');
    setActionError('');
    try {
      if (id) await onMarkRead?.(id);
      else await onMarkAllRead?.();
    } catch {
      setActionError(properties.preview ? text.notificationActionError : text.liveNotificationActionError);
    } finally {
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
      preview={properties.preview}
    >
      <section className="student-notifications" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
        <header className="student-page-header">
          <h1>{text.notificationsTitle}</h1>
          <p>{text.notificationsSubtitle}</p>
        </header>
        {properties.preview && <Alert variant="info">{text.previewNotifications}</Alert>}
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
            disabled={!unread.length || !onMarkAllRead || loading || Boolean(error)}
            onClick={() => void markRead()}
          >
            {text.markAllRead}
          </Button>
        </div>

        {loading ? (
          <Card><Spinner label={properties.preview ? text.loadingNotifications : text.liveLoadingNotifications} /></Card>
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
                onMarkRead={onMarkRead ? (id) => void markRead(id) : undefined}
                onOpen={onOpen}
                preview={properties.preview}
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
  onMarkRead?: (id: string) => void;
  onOpen?: (destination: StudentNotificationDestination) => void;
  preview?: boolean;
}) {
  const { notification, language, clock, busy, onMarkRead, onOpen } = properties;
  const text = engagementText[language];
  const room = notification.room?.name[language] ?? '';
  const title = notification.kind === 'generic' ? notification.title : text[notification.kind];
  const message = notificationMessage(notification, language);
  const destination = destinationHref(notification.destination);
  const href = destination && properties.preview ? '#preview/' + destination.slice(1) : destination;
  const timestamp = notificationRelativeTime(notification, clock, language, text);

  return (
    <article className={`student-notification-item ${notification.read ? '' : 'is-unread'}`}>
      <div className="student-notification-icon"><i className={`bi bi-${icons[notification.kind]}`} aria-hidden="true" /></div>
      <div className="student-notification-copy">
        <h2>{title}</h2>
        <p>{message}</p>
        <time dateTime={notification.createdAt}>{timestamp}</time>
      </div>
      <div className="student-notification-actions">
        {!notification.read && onMarkRead && (
          <Button variant="link" disabled={busy} onClick={() => onMarkRead(notification.id)}>
            {text.markRead}
          </Button>
        )}
        {href && notification.destination && (
          <a
            href={href}
            aria-label={`${title}: ${room}`}
            onClick={(event) => {
              if (
                onOpen &&
                event.button === 0 &&
                !event.ctrlKey &&
                !event.metaKey &&
                !event.shiftKey &&
                !event.altKey
              ) {
                event.preventDefault();
                onOpen(notification.destination!);
              }
            }}
          >
            <i className="bi bi-arrow-right" aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
  );
}

function notificationMessage(notification: StudentNotification, language: keyof typeof engagementText) {
  const text = engagementText[language];
  const room = notification.room?.name[language] ?? '—';
  if (notification.kind === 'generic') return notification.message;
  if (notification.kind === 'bookingConfirmed') {
    return text.bookingConfirmedMessage
      .replace('{room}', room)
      .replace('{date}', notification.startsAt ? formatBookingDate(notification.startsAt, language, false) : '—')
      .replace('{start}', notification.startsAt ? bookingHour(notification.startsAt) : '—')
      .replace('{end}', notification.endsAt ? bookingHour(notification.endsAt) : '—');
  }
  if (notification.kind === 'bookingCancelled') {
    return text.bookingCancelledMessage.replace('{reference}', notification.reference ?? '—');
  }
  if (notification.kind === 'roomUpdated') {
    return text.roomUpdatedMessage.replace('{room}', room);
  }
  return text.accountApprovedMessage;
}

function destinationHref(destination?: StudentNotificationDestination) {
  if (!destination) return undefined;
  if (destination.type === 'bookings') return '#bookings';
  if (destination.type === 'rooms') return '#rooms';
  return `#rooms/${encodeURIComponent(destination.roomId)}`;
}
