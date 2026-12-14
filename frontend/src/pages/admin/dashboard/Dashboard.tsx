import { useContext, useState } from 'react';
import { BarChart, Card, Select, StatCard } from '../../../components';
import { campusReportPath, reportExportUrl, type CampusReport } from '../../../api/admin/analytics';
import { roomsPath, type AdminRoom } from '../../../api/admin/rooms';
import { adminLayoutText } from '../../../language/translations/admin/adminLayout';
import { dashboardText } from '../../../language/translations/admin/dashboard';
import { locales } from '../../../language/languages';
import { SessionContext } from '../../../auth/Session';
import { campusMidnight, campusTimezone } from '../../../campusTime';
import { formatDate } from '../adminHelpers';
import ContentPage, { type PageProps } from '../components/ContentPage';
import DateButton from '../components/DateButton';
import LoadError from '../components/LoadError';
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

  function makeReportQuery() {
    const { start, end } = selectedDates;
    const query = new URLSearchParams();
    if (start) query.set('from', campusMidnight(start));
    if (start || end) query.set('to', campusMidnight(end || start, 1));
    const from = query.get('from');
    const to = query.get('to');
    const days = from && to ? (Date.parse(to) - Date.parse(from)) / 86_400_000 : 1;
    if (days <= 0 || days > 366) return null;
    if (selectedType) query.set('type', selectedType);
    if (selectedRoomId) query.set('roomId', selectedRoomId);
    return query;
  }
  const reportQuery = makeReportQuery();
  const reportRequest = useAdminData<CampusReport>(reportQuery ? campusReportPath(reportQuery) : '');
  const reportFromApi = reportRequest.data;

  const roomsRequest = useAdminData<AdminRoom[]>(roomsPath);
  const roomsFromApi = roomsRequest.data ?? [];

  const apiError = reportRequest.error || roomsRequest.error;

  function changeStartDate(start: string) {
    const keepEnd = selectedDates.end && start <= selectedDates.end;
    setSelectedDates({ start, end: keepEnd ? selectedDates.end : start });
  }

  function changeType(type: string) {
    setSelectedType(type);
    setSelectedRoomId('');
  }

  function refreshData() {
    reportRequest.reload();
    roomsRequest.reload();
  }

  function showFilters() {
    return (
      <Card flush>
        <div className="admin-filters">
          <DateButton
            id="dashboard-start"
            label={`${labels.date} · ${labels.from}`}
            language={language}
            value={selectedDates.start}
            onChange={changeStartDate}
          />
          <DateButton
            id="dashboard-end"
            label={`${labels.date} · ${labels.to}`}
            language={language}
            value={selectedDates.end}
            min={selectedDates.start}
            error={reportQuery ? undefined : labels.dateError}
            onChange={(end) => setSelectedDates({ ...selectedDates, end })}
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
            onChange={(event) => setSelectedRoomId(event.target.value)}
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
        <StatCard label={labels.occupancy} value={percentFormat.format(report.utilization)} hint={labels.occupancyHint} />
      </div>
    );
  }

  function showCharts(report: CampusReport) {
    const dayIndex = report.daily.findIndex((item) => item.date === clickedDay);
    const day = report.daily[dayIndex];
    const shown = day ?? report;
    return (
      <div className="admin-split">
        <Card>
          <BarChart
            title={labels.dailyBookings}
            emptyMessage={labels.noActivity}
            formatValue={(value) => numberFormat.format(value)}
            items={report.daily.map((item) => ({
              label: dayFormat.format(new Date(`${item.date}T12:00:00Z`)),
              value: item.bookings,
            }))}
            activeIndex={dayIndex}
            onSelect={(index) => setClickedDay(index === dayIndex ? '' : report.daily[index].date)}
          />
        </Card>
        <Card>
          <PieChart
            title={day ? `${labels.statusShare} · ${formatDate(day.date, language)}` : labels.statusShare}
            emptyMessage={labels.noActivity}
            formatValue={(value) => numberFormat.format(value)}
            items={[
              { label: labels.confirmed, value: shown.bookings - shown.cancelled, color: 'var(--color-success)' },
              { label: labels.cancelled, value: shown.cancelled, color: 'var(--color-danger)' },
            ]}
          />
        </Card>
      </div>
    );
  }

  return (
    <ContentPage
      language={language}
      activePage="dashboard"
      title={labels.title}
      actionError={reportFromApi ? apiError : undefined}
      actions={reportFromApi && reportQuery && (
        <a className="btn btn-outline-secondary" href={reportExportUrl(reportQuery)} download="campus.csv">
          <i className="bi bi-download" aria-hidden="true" /> {labels.exportCsv}
        </a>
      )}
    >
      {showFilters()}

      {!isSocketConnected && !apiError && (
        <p className="admin-live" role="status">{labels.reconnecting}</p>
      )}

      {!reportFromApi && reportRequest.loading && <Skeleton label={adminLayoutText[language].loading} />}
      {!reportFromApi && !reportRequest.loading && apiError && (
        <LoadError language={language} error={apiError} onRetry={refreshData} />
      )}

      {reportFromApi && (
        <>
          {showNumbers(reportFromApi)}
          {showCharts(reportFromApi)}
        </>
      )}
    </ContentPage>
  );
}
