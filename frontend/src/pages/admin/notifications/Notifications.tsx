import { Alert, Button, EmptyState, Spinner } from '../../../components';
import { type AdminNotification } from '../../../api/admin/notifications';
import { apiErrorMessage } from '../../../i18n/apiErrors';
import type { Language } from '../../../i18n/languages';
import { notificationText } from '../../../i18n/notifications';
import { formatDate } from '../adminHelpers';
import { useNotifications } from './useNotifications';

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
  const notifications = useNotifications(language);
  const { text } = notifications;

  return (
    <div ref={notifications.root} className="admin-notifications">
      <button
        ref={notifications.trigger}
        type="button"
        className="bookit-icon-button position-relative"
        aria-label={text.notifications}
        aria-expanded={notifications.menuOpen}
        aria-controls="admin-notifications-panel"
        onClick={() => (notifications.menuOpen ? notifications.close() : notifications.setMenuOpen(true))}
      >
        <i className="bi bi-bell" aria-hidden="true" />
        {notifications.unread && <span className="position-absolute top-0 end-0 p-1 bg-danger rounded-circle" aria-hidden="true" />}
      </button>
      {notifications.menuOpen && (
        <section id="admin-notifications-panel" className="admin-notifications-panel" aria-label={text.notifications}>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 p-3 border-bottom">
            <h2 className="fs-6 m-0">{text.notifications}</h2>
            <Button
              variant="link"
              className="btn-sm"
              disabled={!notifications.unread || notifications.locked}
              onClick={() => notifications.markRead()}
            >
              {text.markAllRead}
            </Button>
          </div>
          {notifications.actionError && (
            <Alert variant="danger" role="alert">
              {apiErrorMessage(notifications.actionError, language) || notifications.actionError}
            </Alert>
          )}
          {notifications.api.loading && !notifications.api.data ? (
            <div className="p-3">
              <Spinner label={notifications.common.loading} />
            </div>
          ) : notifications.api.error ? (
            <div className="p-3">
              <Alert variant="danger" role="alert">
                {apiErrorMessage(notifications.api.error, language) || notifications.api.error}
              </Alert>
              <Button variant="link" onClick={notifications.api.reload}>
                {notifications.common.retry}
              </Button>
            </div>
          ) : notifications.visible.length === 0 ? (
            <EmptyState icon="bell" title={text.noNotifications} />
          ) : (
            notifications.visible.map((item) => (
              <article key={item.id} className={item.isRead ? 'admin-note' : 'admin-note is-unread'}>
                <i className={`bi bi-${icon(item)} text-primary`} aria-hidden="true" />
                <div className="admin-note-content">
                  <h3>
                    {!item.isRead && <span className="visually-hidden">{text.unread}: </span>}
                    {notificationText(item, language).title}
                  </h3>
                  <p>{notificationText(item, language).message}</p>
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
                        disabled={notifications.locked}
                        onClick={() => notifications.markRead(item.id)}
                      >
                        <i className="bi bi-check2" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      className="bookit-icon-button is-danger"
                      title={text.delete}
                      aria-label={text.delete}
                      disabled={notifications.locked}
                      onClick={() => notifications.remove(item.id)}
                    >
                      <i className="bi bi-trash3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))
          )}
          {!notifications.expanded && notifications.source.length > 4 && (
            <div className="p-2 border-top">
              <Button variant="link" className="w-100" onClick={() => notifications.setExpanded(true)}>
                {text.showMore}
              </Button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
