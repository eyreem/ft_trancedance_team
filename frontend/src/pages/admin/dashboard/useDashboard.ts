import { useContext, useState } from 'react';
import type { CampusReport } from '../../../api/admin/analytics';
import { campusReportPath, reportExportUrl } from '../../../api/admin/analytics';
import { bookingsPath, type ApiBooking as ReportBooking } from '../../../api/admin/reservations';
import { roomsPath, type AdminRoom } from '../../../api/admin/rooms';
import { dashboardText } from '../../../i18n/admin/dashboard';
import type { Language } from '../../../i18n/languages';
import { locales } from '../../../i18n/languages';
import { SessionContext } from '../../../Session';
import { campusMidnight, campusTimezone, formatDate } from '../adminHelpers';
import { useAdminData } from '../useAdminData';

export function useDashboard(language: Language) {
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
  const reportApi = useAdminData<CampusReport>(invalidRange ? '' : campusReportPath(query));
  const roomsApi = useAdminData<AdminRoom[]>(roomsPath);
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
  const bookingsApi = useAdminData<{ items: ReportBooking[]; total: number }>(report && !invalidRange ? bookingsPath(details) : '');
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
    link.href = reportExportUrl(format, search);
    link.download = 'campus.' + format;
    link.click();
  }

  function refresh() {
    reportApi.reload();
    roomsApi.reload();
    bookingsApi.reload();
  }

  return {
    text,
    number,
    percent,
    range,
    setRange,
    type,
    setType,
    roomId,
    setRoomId,
    setSelectedDay,
    invalidRange,
    detailPage,
    setDetailPage,
    connected,
    reportApi,
    report,
    rooms,
    daily,
    activeDay,
    bookingsApi,
    snapshot,
    failure,
    bookings,
    cancellations,
    cancellationRate,
    bookedHours,
    occupancy,
    detailTitle,
    exportReport,
    refresh,
  };
}
