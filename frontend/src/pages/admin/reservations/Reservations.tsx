import { Alert, Button, Card, EmptyState, Input, Select, StatusBadge, statusTone, Table } from '../../../components';
import { adminLayoutText } from '../../../i18n/admin/adminLayout';
import { campusTimezone } from '../adminHelpers';
import AdminLayout, { type PageProps } from '../AdminLayout';
import Pagination from '../ui/Pagination';
import Skeleton from '../ui/Skeleton';
import When from '../ui/When';
import { useReservations } from './useReservations';


export default function Reservations({ language }: PageProps) {
  const page = useReservations(language);
  const { text } = page;

  if (page.selectedId && !page.selected) {
    return (
      <AdminLayout
        language={language}
        back
        activePage="reservations"
        title={text.viewDetails}
        loading={page.loading}
        error={page.loadError}
        onRetry={page.selectedApi.reload}
      />
    );
  }

  if (page.selected) {
    const state = page.bookingStatus(page.selected);
    return (
      <AdminLayout
        language={language}
        back
        activePage="reservations"
        title={`${page.cancelling ? text.cancelReservation : text.viewDetails} #${page.selected.id.slice(0, 8)}`}
        description={text.reservationsDescription}
        loading={page.loading}
        error={page.loadError}
        onRetry={() => page.reload()}
        actionError={page.actionError}
      >
        <Card
          className="admin-narrow"
          title={<bdi>{page.selected.room.name}</bdi>}
          action={<StatusBadge tone={statusTone[state]}>{text[state]}</StatusBadge>}
        >
          <div className="admin-form">
            <dl className="admin-facts">
              <div>
                <dt>{text.date}</dt>
                <dd>
                  <When start={page.selected.startsAt} end={page.selected.endsAt} language={language} />
                </dd>
              </div>
              <div>
                <dt>{text.student}</dt>
                <dd>
                  {page.selected.user?.name && (
                    <strong>
                      <bdi>{page.selected.user.name}</bdi>
                    </strong>
                  )}
                  <bdi>{page.studentEmail(page.selected)}</bdi>
                </dd>
              </div>
              <div>
                <dt>{text.room}</dt>
                <dd>
                  <strong>
                    <bdi>{page.selected.room.name}</bdi>
                  </strong>
                  <bdi>{page.selected.room.location}</bdi>
                </dd>
              </div>
            </dl>

            {page.cancelling ? (
              <>
                <Alert variant="warning">{text.cancellationHint}</Alert>
                <div className="admin-form-actions">
                  <Button variant="danger" loading={page.busy} onClick={page.cancel} disabled={!page.canCancel(page.selected)}>
                    {text.cancelReservation}
                  </Button>
                  <Button variant="outline-secondary" disabled={page.busy} onClick={() => page.setCancelling(false)}>
                    {text.cancel}
                  </Button>
                </div>
              </>
            ) : (
              <div className="admin-form-actions">
                {page.canCancel(page.selected) && (
                  <Button variant="outline-danger" onClick={() => page.setCancelling(true)}>
                    {text.cancelReservation}
                  </Button>
                )}
                <Button variant="outline-secondary" onClick={() => page.setSelectedId('')}>
                  {text.cancel}
                </Button>
              </div>
            )}
          </div>
        </Card>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      language={language}
      activePage="reservations"
      title={text.reservations}
      description={text.reservationsDescription}
      error={page.loadError}
      onRetry={() => page.reload()}
      actionError={page.actionError}
      actions={
        <Button variant="outline-secondary" disabled={page.busy || page.invalidRange || !page.rows.length} onClick={page.exportRows}>
          <i className="bi bi-download" aria-hidden="true" />
          {text.exportCsv}
        </Button>
      }
    >
      <Card flush>
        <div className="admin-filters">
          <Input
            id="reservation-start"
            label={`${text.date} · ${text.from}`}
            type="date"
            value={page.range.start}
            onChange={(event) => {
              page.setPageNumber(1);
              const start = event.target.value;
              page.setRange({
                start,
                end: page.range.end && start > page.range.end ? '' : page.range.end,
              });
            }}
          />
          <Input
            id="reservation-end"
            label={`${text.date} · ${text.to}`}
            type="date"
            value={page.range.end}
            min={page.range.start || undefined}
            error={page.invalidRange ? text.dateError : undefined}
            onChange={(event) => {
              page.setPageNumber(1);
              page.setRange({
                ...page.range,
                end: event.target.value,
              });
            }}
          />
          <Select
            id="reservation-room"
            label={text.room}
            value={page.roomId}
            onChange={(event) => {
              page.setRoomId(event.target.value);
              page.setPageNumber(1);
            }}
          >
            <option value="">{text.all}</option>
            {page.rooms.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name}
              </option>
            ))}
          </Select>
          <Select
            id="reservation-status"
            label={text.status}
            value={page.status}
            onChange={(event) => {
              page.setStatus(event.target.value);
              page.setPageNumber(1);
            }}
          >
            <option value="">{text.allStatuses}</option>
            {(['confirmed', 'cancelled', 'completed'] as const).map((value) => (
              <option key={value} value={value}>
                {text[value]}
              </option>
            ))}
          </Select>
        </div>
        {page.loading ? (
          <Skeleton label={adminLayoutText[language].loading} />
        ) : page.rows.length === 0 ? (
          <EmptyState
            icon="calendar-event"
            title={text.noResults}
            action={
              page.hasFilters && (
                <Button
                  variant="outline-secondary"
                  onClick={() => {
                    page.setRange({ start: '', end: '' });
                    page.setRoomId('');
                    page.setStatus('');
                    page.setPageNumber(1);
                  }}
                >
                  {adminLayoutText[language].clearFilters}
                </Button>
              )
            }
          />
        ) : (
          <Table
            caption={text.reservations}
            columns={[text.room, text.student, `${text.date} · ${campusTimezone}`, text.status, text.actions]}
            className="is-wide"
          >
            {page.rows.map((booking) => {
              const state = page.bookingStatus(booking);
              return (
                <tr key={booking.id} role="row">
                  <td role="cell" className="is-main" data-label={text.room}>
                    <div className="admin-cell">
                      <strong>
                        <bdi>{booking.room.name}</bdi>
                      </strong>
                      <span className="admin-code" title={booking.id}>
                        {booking.id.slice(0, 8)}
                      </span>
                    </div>
                  </td>
                  <td role="cell" data-label={text.student}>
                    <div className="admin-cell">
                      {booking.user?.name && <bdi>{booking.user.name}</bdi>}
                      <small className={booking.user?.name ? undefined : 'is-only'}>
                        <bdi>{page.studentEmail(booking)}</bdi>
                      </small>
                    </div>
                  </td>
                  <td role="cell" data-label={`${text.date} · ${campusTimezone}`}>
                    <When start={booking.startsAt} end={booking.endsAt} language={language} />
                  </td>
                  <td role="cell" data-label={text.status}>
                    <StatusBadge tone={statusTone[state]}>{text[state]}</StatusBadge>
                  </td>
                  <td role="cell" className="is-actions" data-label={text.actions}>
                    <div className="admin-row-actions">
                      <Button variant="soft" onClick={() => page.openBooking(booking)}>
                        {text.viewDetails}
                      </Button>
                      {page.canCancel(booking) && (
                        <Button variant="outline-danger" disabled={page.busy} onClick={() => page.openBooking(booking, true)}>
                          {text.cancelReservation}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
        {(page.pageNumber > 1 || page.total > 0) && (
          <Pagination
            language={language}
            page={page.pageNumber}
            pageSize={20}
            total={page.total}
            disabled={page.bookingsApi.loading}
            onChange={page.setPageNumber}
          />
        )}
      </Card>
    </AdminLayout>
  );
}
