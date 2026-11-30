import { useContext, useState } from 'react';
import { SessionContext } from '../../Session';
import { useAdminData, type ApiBooking as ReportBooking } from './adminApi';
import type { AdminRoom } from './adminData';
import { usersText } from '../../i18n/admin/users';
import {
  Alert,
  BarChart,
  Button,
  Card,
  Input,
  EmptyState,
  ProgressBar,
  Select,
  StatCard,
  Table,
  type TableColumn,
} from '../../components';
import { analyticsText } from '../../i18n/admin/analytics';
import { locales } from '../../i18n/languages';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout from './AdminLayout';
import { campusTimezone, campusMidnight, formatDate } from './adminHelpers';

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

export default function Analytics() {
  const { language, setLanguage } = useLanguage();
  const text = analyticsText[language];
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
  if (range.end) query.set('to', campusMidnight(range.end, 1));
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
  const details = new URLSearchParams(search);
  if (activeDay) {
    const from = campusMidnight(activeDay);
    const to = campusMidnight(activeDay, 1);
    if (report && report.from < from) details.set('from', from);
    if (report && report.to > to) details.set('to', to);
  }
  details.set('statuses', 'confirmed,cancelled');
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

  let detailTitle = text.reservations;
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

  const columns: TableColumn<ReportBooking>[] = [
    {
      key: 'id',
      header: text.reservations,
      render: (booking) => <span title={booking.id}>{booking.id.slice(0, 8)}</span>,
    },
    {
      key: 'room',
      header: text.room,
      render: (booking) => booking.room.name,
    },
    {
      key: 'date',
      header: text.start,
      render: (booking) => formatDate(booking.startsAt, language),
    },
    {
      key: 'status',
      header: text.status,
      render: (booking) => text[booking.status],
    },
  ];

  return (
    <AdminLayout
      activePage="analytics"
      language={language}
      onLanguageChange={setLanguage}
      title={text.analytics}
      description={text.analyticsDescription}
      loading={!report && reportApi.loading}
      error={!report ? failure : undefined}
      actionError={report ? failure : undefined}
      onRetry={refresh}
      actions={
        <Button variant="outline-secondary" onClick={refresh}>
          {text.refresh}
        </Button>
      }
    >
      <Card className="filters-card">
        {!range.start && !range.end && (
          <p className="small text-secondary">{text.defaultRangeHint}</p>
        )}
        <div className="row g-3">
          <div className="col-12 col-md-6 col-lg-3">
            <Input
              id="analytics-start"
              label={`${text.date} · ${text.from}`}
              type="date"
              value={range.start}
              onChange={(event) => {
                const start = event.target.value;
                setRange({
                  start,
                  end: range.end && start > range.end ? '' : range.end,
                });
                setSelectedDay('');
                setDetailPage(1);
              }}
            />
          </div>
          <div className="col-12 col-md-6 col-lg-3">
            <Input
              id="analytics-end"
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
          </div>
          <div className="col-12 col-md-6 col-lg-3">
            <Select
              id="analytics-type"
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
          </div>
          <div className="col-12 col-md-6 col-lg-3">
            <Select
              id="analytics-room"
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
        </div>
        <div className="d-flex flex-wrap gap-2 mt-3">
          <Button
            variant="outline-secondary"
            disabled={invalidRange || !report}
            onClick={() => exportReport('csv')}
          >
            {text.exportCsv}
          </Button>
          <Button
            variant="outline-secondary"
            disabled={invalidRange || !report}
            onClick={() => exportReport('json')}
          >
            {text.exportJson}
          </Button>
        </div>
      </Card>
      {invalidRange && <Alert variant="warning">{text.dateError}</Alert>}
      {!connected && !failure && <p role="status">{text.reconnecting}</p>}
      {report && (
        <>
          <div className="row g-3 mb-3 overview-metrics">
            <div className="col-12 col-md-6 col-xl-3">
              <StatCard
                label={text.reservations}
                value={number.format(bookings)}
                hint={text.selectedRange}
              />
            </div>
            <div className="col-12 col-md-6 col-xl-3">
              <StatCard
                label={text.cancellations}
                value={number.format(cancellations)}
                hint={percent.format(cancellationRate)}
              />
            </div>
            <div className="col-12 col-md-6 col-xl-3">
              <StatCard
                label={text.bookedHours}
                value={number.format(bookedHours)}
                hint={text.excludesCancelled}
              />
            </div>
            <div className="col-12 col-md-6 col-xl-3">
              <StatCard label={text.occupancy} value={occupancy} hint={text.occupancyHint} />
            </div>
          </div>
          <div className="row g-3 mb-3">
            <div className="col-12 col-lg-8">
              <Card className="h-100">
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
            </div>
            <div className="col-12 col-lg-4">
              <Card className="h-100">
                <h2 className="h6 mb-4">{text.roomUsage}</h2>
                {report.byRoom.length === 0 ? (
                  <EmptyState title={text.noActivity} />
                ) : (
                  report.byRoom.map((room) => {
                    const ratio = room.utilization;
                    return (
                      <div className="mb-3" key={room.id}>
                        <ProgressBar
                          label={`${room.name} · ${percent.format(ratio)}`}
                          value={ratio * 100}
                          showValue={false}
                        />
                      </div>
                    );
                  })
                )}
              </Card>
            </div>
          </div>
          <Card>
            <Select
              id="analytics-day"
              label={text.selectDay}
              value={activeDay}
              onChange={(event) => {
                setSelectedDay(event.target.value);
                setDetailPage(1);
              }}
            >
              <option value="">{text.allDates}</option>
              {daily.map((item) => (
                <option key={item.date} value={item.date}>
                  {formatDate(item.date, language)}
                </option>
              ))}
            </Select>
            <h2 className="h6 mt-3">{detailTitle}</h2>
            <Table
              caption={text.reservations}
              rows={snapshot?.items ?? []}
              getRowKey={(booking) => booking.id}
              emptyMessage={text.noResults}
              columns={columns}
            />
            {snapshot && (detailPage > 1 || snapshot.total > 20) && (
              <div className="d-flex gap-2">
                <Button disabled={detailPage <= 1} onClick={() => setDetailPage(detailPage - 1)}>
                  {usersText[language].previous}
                </Button>
                <Button
                  disabled={detailPage * 20 >= snapshot.total}
                  onClick={() => setDetailPage(detailPage + 1)}
                >
                  {usersText[language].next}
                </Button>
              </div>
            )}
          </Card>
        </>
      )}
    </AdminLayout>
  );
}
