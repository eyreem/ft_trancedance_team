import { useContext, useState } from 'react';
import { Alert, Button, Input, Select } from '../../components';
import { adminLayoutText } from '../../i18n/admin/adminLayout';
import { dashboardText } from '../../i18n/admin/dashboard';
import { apiErrorMessage } from '../../i18n/apiErrors';
import { locales } from '../../i18n/languages';
import { SessionContext } from '../../Session';
import { useAdminData, type ApiBooking as ReportBooking } from './adminApi';
import type { AdminRoom } from './adminData';
import { campusTimezone, campusMidnight, formatDate } from './adminHelpers';
import AdminLayout, { type PageProps } from './AdminLayout';
import BarChart from '../../components/BarChart';
import EmptyState from '../../components/EmptyState';
import ProgressBar from '../../components/ProgressBar';
import Pagination from './ui/Pagination';
import Card from '../../components/Card';
import Skeleton from './ui/Skeleton';
import StatCard from '../../components/StatCard';

type CampusReport = {
  from: string;
  to: string;
  bookings: number;
  cancelled: number;
  cancellationRate: number;
  occupiedHours: number;
  utilization: number;
  daily: { date: string; bookings: number }[];
  byRoom: { id: string; name: string; utilization: number }[];
};

const statusTones = {
  pending: 'warning',
  confirmed: 'success',
  cancelled: 'secondary',
  rejected: 'danger',
} as const;

export default function Dashboard({ language }: PageProps) {
  const text = dashboardText[language];
  const locale = locales[language];
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const percent = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 1,
  });
  const [range, setRange] = useState({ start: '', end: '' });
  const [type, setType] = useState('');
  const [roomId, setRoomId] = useState('');
  const [selectedDay, setSelectedDay] = useState('');
  const invalidRange = Boolean(range.start && range.end && range.start > range.end);
  const [detailPage, setDetailPage] = useState(1);
  const { connected = false } = useContext(SessionContext) ?? {};
  const query = new URLSearchParams();
  if (range.start) query.set('from', campusMidnight(range.start));
  if (range.end || range.start) query.set('to', campusMidnight(range.end || range.start, 1));
  if (type) query.set('type', type);
  if (roomId) query.set('roomId', roomId);
  const reportApi = useAdminData<CampusReport>(invalidRange ? '' : `analytics/campus?${query}`);
  const roomsApi = useAdminData<AdminRoom[]>('rooms');
  const report = reportApi.data;
  const rooms = roomsApi.data ?? [];
  if (report) {
    query.set('from', report.from);
    query.set('to', report.to);
  }
  const search = query.toString();

  const days = report?.daily.map((row) => row.date) ?? [];
  const dayLabel = new Intl.DateTimeFormat(locale, {
    timeZone: campusTimezone,
    day: 'numeric',
    month: 'short',
  });
  const daily = (report?.daily ?? []).map((item) => ({
    date: item.date,
    label: dayLabel.format(new Date(`${item.date}T12:00:00Z`)),
    value: item.bookings,
  }));
  const activeDay = days.includes(selectedDay) ? selectedDay : '';
  const showUpcoming = !range.start && !range.end && !activeDay;
  const details = new URLSearchParams(search);
  if (showUpcoming) {
    details.delete('from');
    details.delete('to');
    details.set('period', 'upcoming');
  }
  if (activeDay) {
    const from = campusMidnight(activeDay);
    const to = campusMidnight(activeDay, 1);
    if (report && report.from < from) details.set('from', from);
    if (report && report.to > to) details.set('to', to);
  }
  details.set('statuses', showUpcoming ? 'confirmed' : 'confirmed,cancelled');
  details.set('page', String(detailPage));
  const bookingsApi = useAdminData<{ items: ReportBooking[]; total: number }>(
    report && !invalidRange ? `bookings?${details}` : '',
  );
  const snapshot = bookingsApi.data;
  const failure = reportApi.error || roomsApi.error || bookingsApi.error;
  const bookings = report?.bookings ?? 0;
  const cancellations = report?.cancelled ?? 0;
  const cancellationRate = report?.cancellationRate ?? 0;
  const bookedHours = report?.occupiedHours ?? 0;
  const occupancy = report ? percent.format(report.utilization) : '—';

  let detailTitle = showUpcoming ? text.upcomingReservations : text.reservations;
  if (activeDay) detailTitle = `${text.selectedDay}: ${formatDate(activeDay, language)}`;

  function exportReport(format: 'csv' | 'json') {
    const link = document.createElement('a');
    link.href = '/campus-api/analytics/campus/export.' + format + '?' + search;
    link.download = 'campus.' + format;
    link.click();
  }

  function refresh() {
    reportApi.reload();
    roomsApi.reload();
    bookingsApi.reload();
  }

  return (
    <AdminLayout
      language={language}
      activePage="dashboard"
      title={text.title}
      description={text.description}
      actionError={report ? failure : undefined}
      actions={
        <Button variant="outline-secondary" onClick={refresh}>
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
            value={range.start}
            onChange={(event) => {
              const start = event.target.value;
              setRange({
                start,
                end: range.end && start <= range.end ? range.end : start,
              });
              setSelectedDay('');
              setDetailPage(1);
            }}
          />
          <Input
            id="dashboard-end"
            label={`${text.date} · ${text.to}`}
            type="date"
            value={range.end}
            min={range.start || undefined}
            error={invalidRange ? text.dateError : undefined}
            onChange={(event) => {
              setRange({
                ...range,
                end: event.target.value,
              });
              setSelectedDay('');
              setDetailPage(1);
            }}
          />
          <Select
            id="dashboard-type"
            label={text.type}
            value={type}
            onChange={(event) => {
              setType(event.target.value);
              setRoomId('');
              setSelectedDay('');
              setDetailPage(1);
            }}
          >
            <option value="">{text.allTypes}</option>
            <option value="study">{text.study}</option>
            <option value="meeting">{text.meeting}</option>
          </Select>
          <Select
            id="dashboard-room"
            label={text.room}
            value={roomId}
            onChange={(event) => {
              setRoomId(event.target.value);
              setSelectedDay('');
              setDetailPage(1);
            }}
          >
            <option value="">{text.all}</option>
            {rooms
              .filter((room) => !type || room.type === type)
              .map((room) => (
                <option value={room.id} key={room.id}>
                  {room.name}
                </option>
              ))}
          </Select>
        </div>
        {!range.start && !range.end && (
          <div className="admin-card-footer">
            <p className="admin-muted">{text.defaultRangeHint}</p>
          </div>
        )}
      </Card>

      {!connected && !failure && <p className="admin-live" role="status">{text.reconnecting}</p>}

      {!report && reportApi.loading && <Skeleton label={adminLayoutText[language].loading} />}
      {!report && !reportApi.loading && failure && (
        <div className="card card-body admin-failure" role="alert">
          <span className="bookit-tile is-danger"><i className="bi bi-exclamation-circle" aria-hidden="true" /></span>
          <h2>{adminLayoutText[language].loadError}</h2>
          <p>{apiErrorMessage(failure, language) || failure}</p>
          <Button onClick={refresh}>{adminLayoutText[language].retry}</Button>
        </div>
      )}
      {invalidRange && <Alert variant="warning">{text.dateError}</Alert>}

      {report && (
        <>
          <div className="admin-stats">
            <StatCard label={text.reservations} value={number.format(bookings)} hint={text.selectedRange} />
            <StatCard label={text.cancellations} value={number.format(cancellations)} hint={percent.format(cancellationRate)} />
            <StatCard label={text.bookedHours} value={number.format(bookedHours)} hint={text.excludesCancelled} />
            <StatCard label={text.occupancy} value={occupancy} hint={text.occupancyHint} />
          </div>
          <div className="admin-split is-stretch">
            <Card>
              <BarChart
                title={text.dailyBookings}
                emptyMessage={text.noActivity}
                formatValue={(value) => number.format(value)}
                items={daily}
                activeIndex={daily.findIndex((item) => item.date === activeDay)}
                onSelect={(index) => {
                  setSelectedDay(daily[index].date);
                  setDetailPage(1);
                }}
              />
            </Card>
            <Card title={text.roomUsage}>
              {report.byRoom.length === 0 ? (
                <EmptyState icon="door-closed" title={text.noActivity} />
              ) : (
                <div className="bookit-meters">
                  {report.byRoom.map((room) => (
                    <ProgressBar
                      key={room.id}
                      label={room.name}
                      value={room.utilization * 100}
                      text={percent.format(room.utilization)}
                    />
                  ))}
                </div>
              )}
            </Card>
          </div>
          <Card
            flush
            title={detailTitle}
            action={
              <div className="admin-inline-field">
                <Select
                  id="dashboard-day"
                  label={text.selectDay}
                  value={activeDay}
                  onChange={(event) => {
                    setSelectedDay(event.target.value);
                    setDetailPage(1);
                  }}
                >
                  <option value="">{!range.start && !range.end ? text.upcomingReservations : text.allDates}</option>
                  {daily.map((item) => (
                    <option key={item.date} value={item.date}>
                      {formatDate(item.date, language)}
                    </option>
                  ))}
                </Select>
              </div>
            }
          >
            {bookingsApi.loading && !snapshot ? (
              <Skeleton label={adminLayoutText[language].loading} />
            ) : (snapshot?.items ?? []).length === 0 ? (
              <EmptyState icon="calendar-event" title={text.noResults} />
            ) : (
              <div className="bookit-table-wrap">
                <table className="bookit-table" role="table">
                  <caption className="visually-hidden">{text.reservations}</caption>
                  <thead role="rowgroup">
                    <tr role="row">
                      <th role="columnheader" scope="col" className="is-main">{text.room}</th>
                      <th role="columnheader" scope="col">{text.start}</th>
                      <th role="columnheader" scope="col">{text.status}</th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {(snapshot?.items ?? []).map((booking) => (
                      <tr key={booking.id} role="row">
                        <td role="cell" className="is-main" data-label={text.room}>
                          <div className="admin-cell">
                            <strong><bdi>{booking.room.name}</bdi></strong>
                            <span className="admin-code" title={booking.id}>{booking.id.slice(0, 8)}</span>
                          </div>
                        </td>
                        <td role="cell" data-label={text.start}>{formatDate(booking.startsAt, language)}</td>
                        <td role="cell" data-label={text.status}><span className={`badge bookit-status text-bg-${statusTones[booking.status]}`}>{text[booking.status]}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {snapshot && (detailPage > 1 || snapshot.total > 0) && (
              <Pagination
                language={language}
                page={detailPage}
                pageSize={20}
                total={snapshot.total}
                disabled={bookingsApi.loading}
                onChange={setDetailPage}
              />
            )}
            <div className="admin-card-footer">
              <Button
                variant="outline-secondary"
                disabled={invalidRange || !report}
                onClick={() => exportReport('csv')}
              >
                <i className="bi bi-download" aria-hidden="true" />
                {text.exportCsv}
              </Button>
              <Button
                variant="outline-secondary"
                disabled={invalidRange || !report}
                onClick={() => exportReport('json')}
              >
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
