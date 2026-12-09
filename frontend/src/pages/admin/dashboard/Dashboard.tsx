import { Alert, BarChart, Button, Card, EmptyState, Input, ProgressBar, Select, StatCard, StatusBadge, statusTone, Table } from '../../../components';
import { adminLayoutText } from '../../../i18n/admin/adminLayout';
import { apiErrorMessage } from '../../../i18n/apiErrors';
import { formatDate } from '../adminHelpers';
import AdminLayout, { type PageProps } from '../AdminLayout';
import Pagination from '../ui/Pagination';
import Skeleton from '../ui/Skeleton';
import { useDashboard } from './useDashboard';


export default function Dashboard({ language }: PageProps) {
  const page = useDashboard(language);
  const { text } = page;

  return (
    <AdminLayout
      language={language}
      activePage="dashboard"
      title={text.title}
      description={text.description}
      actionError={page.report ? page.failure : undefined}
      actions={
        <Button variant="outline-secondary" onClick={page.refresh}>
          <i className="bi bi-arrow-clockwise" aria-hidden="true" />
          {text.refresh}
        </Button>
      }
    >
      <Card flush>
        <div className="admin-filters">
          <Input
            id="dashboard-start"
            label={`${text.date} · ${text.from}`}
            type="date"
            value={page.range.start}
            onChange={(event) => {
              const start = event.target.value;
              page.setRange({
                start,
                end: page.range.end && start <= page.range.end ? page.range.end : start,
              });
              page.setSelectedDay('');
              page.setDetailPage(1);
            }}
          />
          <Input
            id="dashboard-end"
            label={`${text.date} · ${text.to}`}
            type="date"
            value={page.range.end}
            min={page.range.start || undefined}
            error={page.invalidRange ? text.dateError : undefined}
            onChange={(event) => {
              page.setRange({
                ...page.range,
                end: event.target.value,
              });
              page.setSelectedDay('');
              page.setDetailPage(1);
            }}
          />
          <Select
            id="dashboard-type"
            label={text.type}
            value={page.type}
            onChange={(event) => {
              page.setType(event.target.value);
              page.setRoomId('');
              page.setSelectedDay('');
              page.setDetailPage(1);
            }}
          >
            <option value="">{text.allTypes}</option>
            <option value="study">{text.study}</option>
            <option value="meeting">{text.meeting}</option>
          </Select>
          <Select
            id="dashboard-room"
            label={text.room}
            value={page.roomId}
            onChange={(event) => {
              page.setRoomId(event.target.value);
              page.setSelectedDay('');
              page.setDetailPage(1);
            }}
          >
            <option value="">{text.all}</option>
            {page.rooms
              .filter((room) => !page.type || room.type === page.type)
              .map((room) => (
                <option value={room.id} key={room.id}>
                  {room.name}
                </option>
              ))}
          </Select>
        </div>
        {!page.range.start && !page.range.end && (
          <div className="admin-card-footer">
            <p className="admin-muted">{text.defaultRangeHint}</p>
          </div>
        )}
      </Card>

      {!page.connected && !page.failure && (
        <p className="admin-live" role="status">
          {text.reconnecting}
        </p>
      )}

      {!page.report && page.reportApi.loading && <Skeleton label={adminLayoutText[language].loading} />}
      {!page.report && !page.reportApi.loading && page.failure && (
        <div className="card card-body admin-failure" role="alert">
          <span className="bookit-tile is-danger">
            <i className="bi bi-exclamation-circle" aria-hidden="true" />
          </span>
          <h2>{adminLayoutText[language].loadError}</h2>
          <p>{apiErrorMessage(page.failure, language) || page.failure}</p>
          <Button onClick={page.refresh}>{adminLayoutText[language].retry}</Button>
        </div>
      )}
      {page.invalidRange && <Alert variant="warning">{text.dateError}</Alert>}

      {page.report && (
        <>
          <div className="admin-stats">
            <StatCard label={text.reservations} value={page.number.format(page.bookings)} hint={text.selectedRange} />
            <StatCard
              label={text.cancellations}
              value={page.number.format(page.cancellations)}
              hint={page.percent.format(page.cancellationRate)}
            />
            <StatCard label={text.bookedHours} value={page.number.format(page.bookedHours)} hint={text.excludesCancelled} />
            <StatCard label={text.occupancy} value={page.occupancy} hint={text.occupancyHint} />
          </div>
          <div className="admin-split is-stretch">
            <Card>
              <BarChart
                title={text.dailyBookings}
                emptyMessage={text.noActivity}
                formatValue={(value) => page.number.format(value)}
                items={page.daily}
                activeIndex={page.daily.findIndex((item) => item.date === page.activeDay)}
                onSelect={(index) => {
                  page.setSelectedDay(page.daily[index].date);
                  page.setDetailPage(1);
                }}
              />
            </Card>
            <Card title={text.roomUsage}>
              {page.report.byRoom.length === 0 ? (
                <EmptyState icon="door-closed" title={text.noActivity} />
              ) : (
                <div className="bookit-meters">
                  {page.report.byRoom.map((room) => (
                    <ProgressBar
                      key={room.id}
                      label={room.name}
                      value={room.utilization * 100}
                      text={page.percent.format(room.utilization)}
                    />
                  ))}
                </div>
              )}
            </Card>
          </div>
          <Card
            flush
            title={page.detailTitle}
            action={
              <div className="admin-inline-field">
                <Select
                  id="dashboard-day"
                  label={text.selectDay}
                  value={page.activeDay}
                  onChange={(event) => {
                    page.setSelectedDay(event.target.value);
                    page.setDetailPage(1);
                  }}
                >
                  <option value="">{!page.range.start && !page.range.end ? text.upcomingReservations : text.allDates}</option>
                  {page.daily.map((item) => (
                    <option key={item.date} value={item.date}>
                      {formatDate(item.date, language)}
                    </option>
                  ))}
                </Select>
              </div>
            }
          >
            {page.bookingsApi.loading && !page.snapshot ? (
              <Skeleton label={adminLayoutText[language].loading} />
            ) : (page.snapshot?.items ?? []).length === 0 ? (
              <EmptyState icon="calendar-event" title={text.noResults} />
            ) : (
              <Table caption={text.reservations} columns={[{ label: text.room, className: 'is-main' }, { label: text.start }, { label: text.status }]}>
                {(page.snapshot?.items ?? []).map((booking) => (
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
                    <td role="cell" data-label={text.start}>
                      {formatDate(booking.startsAt, language)}
                    </td>
                    <td role="cell" data-label={text.status}>
                      <StatusBadge tone={statusTone[booking.status]}>{text[booking.status]}</StatusBadge>
                    </td>
                  </tr>
                ))}
              </Table>
            )}
            {page.snapshot && (page.detailPage > 1 || page.snapshot.total > 0) && (
              <Pagination
                language={language}
                page={page.detailPage}
                pageSize={20}
                total={page.snapshot.total}
                disabled={page.bookingsApi.loading}
                onChange={page.setDetailPage}
              />
            )}
            <div className="admin-card-footer">
              <Button variant="outline-secondary" disabled={page.invalidRange || !page.report} onClick={() => page.exportReport('csv')}>
                <i className="bi bi-download" aria-hidden="true" />
                {text.exportCsv}
              </Button>
              <Button variant="outline-secondary" disabled={page.invalidRange || !page.report} onClick={() => page.exportReport('json')}>
                <i className="bi bi-download" aria-hidden="true" />
                {text.exportJson}
              </Button>
            </div>
          </Card>
        </>
      )}
    </AdminLayout>
  );
}
