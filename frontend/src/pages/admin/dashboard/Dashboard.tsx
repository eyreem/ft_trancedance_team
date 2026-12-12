import { useContext, useState } from 'react';
import { Alert, BarChart, Button, Card, EmptyState, Input, PieChart, ProgressBar, Select, StatCard, StatusBadge, statusTone, Table, TableCell, TableRow } from '../../../components';
import { campusReportPath, reportExportUrl, type CampusReport } from '../../../api/admin/analytics';
import { bookingsPath, type ApiBooking } from '../../../api/admin/reservations';
import { roomsPath, type AdminRoom } from '../../../api/admin/rooms';
import { adminLayoutText } from '../../../i18n/admin/adminLayout';
import { dashboardText } from '../../../i18n/admin/dashboard';
import { locales } from '../../../i18n/languages';
import { SessionContext } from '../../../Session';
import { campusMidnight, campusTimezone, formatDate, pageSize } from '../adminHelpers';
import ContentPage, { type PageProps } from '../ContentPage';
import LoadError from '../ui/LoadError';
import Pagination from '../ui/Pagination';
import Skeleton from '../ui/Skeleton';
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

  const reportQuery = new URLSearchParams();
  if (selectedDates.start) reportQuery.set('from', campusMidnight(selectedDates.start));
  if (selectedDates.end || selectedDates.start) reportQuery.set('to', campusMidnight(selectedDates.end || selectedDates.start, 1));
  if (selectedType) reportQuery.set('type', selectedType);
  if (selectedRoomId) reportQuery.set('roomId', selectedRoomId);
  const reportRequest = useAdminData<CampusReport>(isRangeInvalid ? '' : campusReportPath(reportQuery));
  const reportFromApi = reportRequest.data;

  const roomsRequest = useAdminData<AdminRoom[]>(roomsPath);
  const roomsFromApi = roomsRequest.data ?? [];

  const reportPeriodQuery = new URLSearchParams(reportQuery);
  if (reportFromApi) {
    reportPeriodQuery.set('from', reportFromApi.from);
    reportPeriodQuery.set('to', reportFromApi.to);
  }

  const reportDays = reportFromApi?.daily.map((item) => item.date) ?? [];
  const selectedDay = reportDays.includes(clickedDay) ? clickedDay : '';
  const hasNoDates = !selectedDates.start && !selectedDates.end;
  const isShowingUpcoming = hasNoDates && !selectedDay;
  const bookingsQuery = new URLSearchParams(reportPeriodQuery);
  if (isShowingUpcoming) {
    bookingsQuery.delete('from');
    bookingsQuery.delete('to');
    bookingsQuery.set('period', 'upcoming');
  }
  if (selectedDay) {
    const dayStart = campusMidnight(selectedDay);
    const dayEnd = campusMidnight(selectedDay, 1);
    if (reportFromApi && reportFromApi.from < dayStart) bookingsQuery.set('from', dayStart);
    if (reportFromApi && reportFromApi.to > dayEnd) bookingsQuery.set('to', dayEnd);
  }
  bookingsQuery.set('statuses', isShowingUpcoming ? 'confirmed' : 'confirmed,cancelled');
  bookingsQuery.set('page', String(tablePage));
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
  let tableTitle = isShowingUpcoming ? labels.upcomingReservations : labels.reservations;
  if (selectedDay) tableTitle = `${labels.selectedDay}: ${formatDate(selectedDay, language)}`;

  function resetTable() {
    setClickedDay('');
    setTablePage(1);
  }

  function selectDay(day: string) {
    setClickedDay(day);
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

  return (
    <ContentPage
      language={language}
      activePage="dashboard"
      title={labels.title}
      actionError={reportFromApi ? apiError : undefined}
      actions={
        <Button variant="outline-secondary" onClick={refreshData}>
          <i className="bi bi-arrow-clockwise" aria-hidden="true" />
          {labels.refresh}
        </Button>
      }
    >
      <Card flush>
        <div className="admin-filters">
          <Input
            id="dashboard-start"
            label={`${labels.date} · ${labels.from}`}
            type="date"
            value={selectedDates.start}
            onChange={(event) => {
              const start = event.target.value;
              const keepEnd = selectedDates.end && start <= selectedDates.end;
              setSelectedDates({ start, end: keepEnd ? selectedDates.end : start });
              resetTable();
            }}
          />
          <Input
            id="dashboard-end"
            label={`${labels.date} · ${labels.to}`}
            type="date"
            value={selectedDates.end}
            min={selectedDates.start || undefined}
            error={isRangeInvalid ? labels.dateError : undefined}
            onChange={(event) => {
              setSelectedDates({ ...selectedDates, end: event.target.value });
              resetTable();
            }}
          />
          <Select
            id="dashboard-type"
            label={labels.type}
            value={selectedType}
            onChange={(event) => {
              setSelectedType(event.target.value);
              setSelectedRoomId('');
              resetTable();
            }}
          >
            <option value="">{labels.allTypes}</option>
            <option value="study">{labels.study}</option>
            <option value="meeting">{labels.meeting}</option>
          </Select>
          <Select
            id="dashboard-room"
            label={labels.room}
            value={selectedRoomId}
            onChange={(event) => {
              setSelectedRoomId(event.target.value);
              resetTable();
            }}
          >
            <option value="">{labels.all}</option>
            {roomsFromApi
              .filter((room) => !selectedType || room.type === selectedType)
              .map((room) => (
                <option value={room.id} key={room.id}>{room.name}</option>
              ))}
          </Select>
        </div>
        {hasNoDates && (
          <div className="admin-card-footer">
            <p className="m-0 small text-body-secondary">{labels.defaultRangeHint}</p>
          </div>
        )}
      </Card>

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
          <div className="admin-stats">
            <StatCard label={labels.reservations} value={numberFormat.format(reportFromApi.bookings)} hint={labels.selectedRange} />
            <StatCard
              label={labels.cancellations}
              value={numberFormat.format(reportFromApi.cancelled)}
              hint={percentFormat.format(reportFromApi.cancellationRate)}
            />
            <StatCard label={labels.bookedHours} value={numberFormat.format(reportFromApi.occupiedHours)} hint={labels.excludesCancelled} />
            <StatCard label={labels.occupancy} value={occupancyPercent} hint={labels.occupancyHint} />
          </div>

          <div className="admin-split">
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
                    { label: labels.confirmed, value: reportFromApi.bookings - reportFromApi.cancelled, color: 'var(--color-success)' },
                    { label: labels.cancelled, value: reportFromApi.cancelled, color: 'var(--color-danger)' },
                  ]}
                />
              </Card>
            </div>
            <Card title={labels.roomUsage}>
              {reportFromApi.byRoom.length === 0 ? (
                <EmptyState icon="door-closed" title={labels.noActivity} />
              ) : (
                <div className="bookit-meters">
                  {reportFromApi.byRoom.map((room) => (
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
          </div>

          <Card
            flush
            title={tableTitle}
            action={
              <div className="admin-inline-field">
                <Select
                  id="dashboard-day"
                  label={labels.selectDay}
                  value={selectedDay}
                  onChange={(event) => selectDay(event.target.value)}
                >
                  <option value="">{hasNoDates ? labels.upcomingReservations : labels.allDates}</option>
                  {chartBars.map((bar) => (
                    <option key={bar.date} value={bar.date}>{formatDate(bar.date, language)}</option>
                  ))}
                </Select>
              </div>
            }
          >
            {bookingsRequest.isFirstLoad ? (
              <Skeleton label={adminLayoutText[language].loading} />
            ) : bookingsFromApi.length === 0 ? (
              <EmptyState icon="calendar-event" title={labels.noResults} />
            ) : (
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
            )}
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
            <div className="admin-card-footer">
              <Button variant="outline-secondary" disabled={isRangeInvalid} onClick={() => exportReport('csv')}>
                <i className="bi bi-download" aria-hidden="true" />
                {labels.exportCsv}
              </Button>
              <Button variant="outline-secondary" disabled={isRangeInvalid} onClick={() => exportReport('json')}>
                <i className="bi bi-download" aria-hidden="true" />
                {labels.exportJson}
              </Button>
            </div>
          </Card>
        </>
      )}
    </ContentPage>
  );
}
