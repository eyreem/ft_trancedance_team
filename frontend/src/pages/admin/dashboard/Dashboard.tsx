import { useContext, useState } from 'react';
import { Alert, BarChart, Button, Card, EmptyState, Input, ProgressBar, Select, StatCard, StatusBadge, statusTone, Table, TableCell, TableRow } from '../../../components';
import { campusReportPath, reportExportUrl, type CampusReport } from '../../../api/admin/analytics';
import { bookingsPath, type ApiBooking } from '../../../api/admin/reservations';
import { roomsPath, type AdminRoom } from '../../../api/admin/rooms';
import { adminLayoutText } from '../../../language/translations/admin/adminLayout';
import { dashboardText } from '../../../language/translations/admin/dashboard';
import { locales } from '../../../language/languages';
import { SessionContext } from '../../../auth/Session';
import { campusMidnight, campusTimezone } from '../../../campusTime';
import { formatDate, pageSize } from '../adminHelpers';
import ContentPage, { type PageProps } from '../components/ContentPage';
import LoadError from '../components/LoadError';
import Pagination from '../components/Pagination';
import PieChart from './PieChart';
import Skeleton from '../components/Skeleton';
import { useAdminData } from '../useAdminData';

export default function Dashboard({ language }: PageProps) {
  const labels = dashboardText[language];
  const locale = locales[language];
  const numberFormat = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const percentFormat = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
  const dayFormat = new Intl.DateTimeFormat(locale, { timeZone: campusTimezone, day: 'numeric', month: 'short' });
  const isSocketConnected = useContext(SessionContext)?.connected ?? false;

  const [selectedDates, setSelectedDates] = useState({ start: '', end: '' });
  const [selectedType, setSelectedType] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [clickedDay, setClickedDay] = useState('');
  const [tablePage, setTablePage] = useState(1);
  const isRangeInvalid = Boolean(selectedDates.start && selectedDates.end && selectedDates.start > selectedDates.end);

  function makeReportQuery() {
    const query = new URLSearchParams();
    if (selectedDates.start) query.set('from', campusMidnight(selectedDates.start));
    if (selectedDates.end || selectedDates.start) query.set('to', campusMidnight(selectedDates.end || selectedDates.start, 1));
    if (selectedType) query.set('type', selectedType);
    if (selectedRoomId) query.set('roomId', selectedRoomId);
    return query;
  }
  const reportQuery = makeReportQuery();
  const reportRequest = useAdminData<CampusReport>(isRangeInvalid ? '' : campusReportPath(reportQuery));
  const reportFromApi = reportRequest.data;

  const roomsRequest = useAdminData<AdminRoom[]>(roomsPath);
  const roomsFromApi = roomsRequest.data ?? [];

  function makeReportPeriodQuery() {
    const query = new URLSearchParams(reportQuery);
    if (reportFromApi) {
      query.set('from', reportFromApi.from);
      query.set('to', reportFromApi.to);
    }
    return query;
  }
  const reportPeriodQuery = makeReportPeriodQuery();
  const reportDays = reportFromApi?.daily.map((item) => item.date) ?? [];
  const selectedDay = reportDays.includes(clickedDay) ? clickedDay : '';

  function makeBookingsQuery() {
    const query = new URLSearchParams(reportPeriodQuery);
    if (selectedDay) {
      const dayStart = campusMidnight(selectedDay);
      const dayEnd = campusMidnight(selectedDay, 1);
      if (reportFromApi && reportFromApi.from < dayStart) query.set('from', dayStart);
      if (reportFromApi && reportFromApi.to > dayEnd) query.set('to', dayEnd);
    }
    query.set('statuses', 'confirmed,cancelled');
    query.set('page', String(tablePage));
    return query;
  }
  const bookingsQuery = makeBookingsQuery();
  const bookingsRequest = useAdminData<{ items: ApiBooking[]; total: number }>(
    reportFromApi && !isRangeInvalid ? bookingsPath(bookingsQuery) : '',
  );
  const bookingsFromApi = bookingsRequest.data?.items ?? [];

  const apiError = reportRequest.error || roomsRequest.error || bookingsRequest.error;
  const occupancyPercent = reportFromApi ? percentFormat.format(reportFromApi.utilization) : '—';
  const chartBars = (reportFromApi?.daily ?? []).map((item) => ({
    date: item.date,
    label: dayFormat.format(new Date(`${item.date}T12:00:00Z`)),
    value: item.bookings,
  }));
  let tableTitle = labels.reservations;
  if (selectedDay) tableTitle = `${labels.selectedDay}: ${formatDate(selectedDay, language)}`;

  function resetTable() {
    setClickedDay('');
    setTablePage(1);
  }

  function changeStartDate(start: string) {
    const keepEnd = selectedDates.end && start <= selectedDates.end;
    setSelectedDates({ start, end: keepEnd ? selectedDates.end : start });
    resetTable();
  }

  function changeEndDate(end: string) {
    setSelectedDates({ ...selectedDates, end });
    resetTable();
  }

  function changeType(type: string) {
    setSelectedType(type);
    setSelectedRoomId('');
    resetTable();
  }

  function changeRoom(roomId: string) {
    setSelectedRoomId(roomId);
    resetTable();
  }

  function selectDay(day: string) {
    setClickedDay(day === selectedDay ? '' : day);
    setTablePage(1);
  }

  function refreshData() {
    reportRequest.reload();
    roomsRequest.reload();
    bookingsRequest.reload();
  }

  function exportReport(format: 'csv' | 'json') {
    const link = document.createElement('a');
    link.href = reportExportUrl(format, reportPeriodQuery.toString());
    link.download = `campus.${format}`;
    link.click();
  }

  function showFilters() {
    return (
      <Card flush>
        <div className="admin-filters">
          <Input
            id="dashboard-start"
            label={`${labels.date} · ${labels.from}`}
            type="date"
            value={selectedDates.start}
            onChange={(event) => changeStartDate(event.target.value)}
          />
          <Input
            id="dashboard-end"
            label={`${labels.date} · ${labels.to}`}
            type="date"
            value={selectedDates.end}
            min={selectedDates.start || undefined}
            error={isRangeInvalid ? labels.dateError : undefined}
            onChange={(event) => changeEndDate(event.target.value)}
          />
          <Select
            id="dashboard-type"
            label={labels.type}
            value={selectedType}
            onChange={(event) => changeType(event.target.value)}
          >
            <option value="">{labels.allTypes}</option>
            <option value="study">{labels.study}</option>
            <option value="meeting">{labels.meeting}</option>
          </Select>
          <Select
            id="dashboard-room"
            label={labels.room}
            value={selectedRoomId}
            onChange={(event) => changeRoom(event.target.value)}
          >
            <option value="">{labels.all}</option>
            {roomsFromApi
              .filter((room) => !selectedType || room.type === selectedType)
              .map((room) => (
                <option value={room.id} key={room.id}>{room.name}</option>
              ))}
          </Select>
        </div>
      </Card>
    );
  }

  function showNumbers(report: CampusReport) {
    return (
      <div className="admin-stats">
        <StatCard label={labels.reservations} value={numberFormat.format(report.bookings)} hint={labels.selectedRange} />
        <StatCard
          label={labels.cancellations}
          value={numberFormat.format(report.cancelled)}
          hint={percentFormat.format(report.cancellationRate)}
        />
        <StatCard label={labels.bookedHours} value={numberFormat.format(report.occupiedHours)} hint={labels.excludesCancelled} />
        <StatCard label={labels.occupancy} value={occupancyPercent} hint={labels.occupancyHint} />
      </div>
    );
  }

  function showCharts(report: CampusReport) {
    return (
      <div className="d-grid gap-3 align-content-start">
        <Card>
          <BarChart
            title={labels.dailyBookings}
            emptyMessage={labels.noActivity}
            formatValue={(value) => numberFormat.format(value)}
            items={chartBars}
            activeIndex={chartBars.findIndex((bar) => bar.date === selectedDay)}
            onSelect={(index) => selectDay(chartBars[index].date)}
          />
        </Card>
        <Card>
          <PieChart
            title={labels.statusShare}
            emptyMessage={labels.noActivity}
            formatValue={(value) => numberFormat.format(value)}
            items={[
              { label: labels.confirmed, value: report.bookings - report.cancelled, color: 'var(--color-success)' },
              { label: labels.cancelled, value: report.cancelled, color: 'var(--color-danger)' },
            ]}
          />
        </Card>
      </div>
    );
  }

  function showRoomUsage(report: CampusReport) {
    return (
      <Card title={labels.roomUsage}>
        {report.byRoom.length === 0 ? (
          <EmptyState icon="door-closed" title={labels.noActivity} />
        ) : (
          <div className="bookit-meters">
            {report.byRoom.map((room) => (
              <ProgressBar
                key={room.id}
                label={room.name}
                value={room.utilization * 100}
                text={percentFormat.format(room.utilization)}
              />
            ))}
          </div>
        )}
      </Card>
    );
  }

  function showRows() {
    if (bookingsRequest.isFirstLoad) return <Skeleton label={adminLayoutText[language].loading} />;
    if (bookingsFromApi.length === 0) return <EmptyState icon="calendar-event" title={labels.noResults} />;
    return (
      <Table
        caption={labels.reservations}
        columns={[{ label: labels.room, className: 'is-main' }, { label: labels.start }, { label: labels.status }]}
      >
        {bookingsFromApi.map((booking) => (
          <TableRow key={booking.id}>
            <TableCell label={labels.room} kind="main">
              <strong><bdi>{booking.room.name}</bdi></strong>
            </TableCell>
            <TableCell label={labels.start}>{formatDate(booking.startsAt, language)}</TableCell>
            <TableCell label={labels.status}>
              <StatusBadge tone={statusTone[booking.status]}>{labels[booking.status]}</StatusBadge>
            </TableCell>
          </TableRow>
        ))}
      </Table>
    );
  }

  function showExportButtons() {
    return (
      <div className="admin-card-footer d-flex flex-wrap align-items-center gap-3 px-3 px-md-4 py-3 border-top">
        <Button variant="outline-secondary" disabled={isRangeInvalid} onClick={() => exportReport('csv')}>
          <i className="bi bi-download" aria-hidden="true" />
          {labels.exportCsv}
        </Button>
        <Button variant="outline-secondary" disabled={isRangeInvalid} onClick={() => exportReport('json')}>
          <i className="bi bi-download" aria-hidden="true" />
          {labels.exportJson}
        </Button>
      </div>
    );
  }

  function showTable() {
    return (
      <Card flush title={tableTitle}>
        {showRows()}
        {bookingsRequest.data && (tablePage > 1 || bookingsRequest.data.total > 0) && (
          <Pagination
            language={language}
            page={tablePage}
            pageSize={pageSize}
            total={bookingsRequest.data.total}
            disabled={bookingsRequest.loading}
            onChange={setTablePage}
          />
        )}
        {showExportButtons()}
      </Card>
    );
  }

  return (
    <ContentPage
      language={language}
      activePage="dashboard"
      title={labels.title}
      actionError={reportFromApi ? apiError : undefined}
    >
      {showFilters()}

      {!isSocketConnected && !apiError && (
        <p className="admin-live" role="status">{labels.reconnecting}</p>
      )}

      {!reportFromApi && reportRequest.loading && <Skeleton label={adminLayoutText[language].loading} />}
      {!reportFromApi && !reportRequest.loading && apiError && (
        <LoadError language={language} error={apiError} onRetry={refreshData} />
      )}
      {isRangeInvalid && <Alert variant="warning">{labels.dateError}</Alert>}

      {reportFromApi && (
        <>
          {showNumbers(reportFromApi)}
          <div className="admin-split">
            {showCharts(reportFromApi)}
            {showRoomUsage(reportFromApi)}
          </div>
          {showTable()}
        </>
      )}
    </ContentPage>
  );
}
