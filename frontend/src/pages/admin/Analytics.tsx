import { useState } from 'react';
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
} from '../../components';
import { analyticsText } from '../../i18n/admin/analytics';
import { locales } from '../../i18n/languages';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import {
  downloadCsv,
  downloadJson,
  campusTimezone,
  dateKey,
  formatDate,
  withinDates,
} from './adminHelpers';
import { previewReservations, previewRooms } from './adminData';
import type { AdminRoom, Reservation } from './adminData';

type Props = PageProps & {
  reservations?: Reservation[];
  rooms?: AdminRoom[];
  onRefresh?: () => void | Promise<void>;
};

export default function Analytics(properties: Props = {}) {
  const {
    language: providedLanguage,
    onLanguageChange,
    reservations,
    rooms = previewRooms,
    onRefresh,
    ...page
  } = properties;

  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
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
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const invalidRange = Boolean(range.start && range.end && range.start > range.end);
  const filteredRooms = rooms.filter((room) => {
    const matchesType = type === '' || room.type === type;
    const matchesRoom = roomId === '' || room.id === roomId;

    return matchesType && matchesRoom;
  });

  const rows = (reservations ?? previewReservations).filter((booking) => {
    if (invalidRange) {
      return false;
    }

    const matchesRoom = filteredRooms.some((room) => room.id === booking.roomId);
    const matchesDates = withinDates(booking.startsAt, range.start, range.end);

    return matchesRoom && matchesDates;
  });
  const bookingsPerDay: Record<string, number> = {};
  const hoursPerRoom: Record<string, number> = {};
  let cancellations = 0;
  let bookedHours = 0;

  for (const booking of rows) {
    const day = dateKey(booking.startsAt);
    bookingsPerDay[day] = (bookingsPerDay[day] ?? 0) + 1;
    if (booking.status === 'cancelled') {
      cancellations++;
      continue;
    }
    const duration = (Date.parse(booking.endsAt) - Date.parse(booking.startsAt)) / 3600000;
    bookedHours += duration;
    hoursPerRoom[booking.roomId] = (hoursPerRoom[booking.roomId] ?? 0) + duration;
  }

  const days = Object.keys(bookingsPerDay).sort();
  const dayLabel = new Intl.DateTimeFormat(locale, {
    timeZone: campusTimezone,
    day: 'numeric',
    month: 'short',
  });
  const daily = days.map((day) => ({
    date: day,
    label: dayLabel.format(new Date(`${day}T12:00:00Z`)),
    value: bookingsPerDay[day],
  }));
  const start = range.start || days[0];
  const end = range.end || days.at(-1);
  const dayCount =
    start && end && !invalidRange
      ? Math.max(
          0,
          (Date.parse(`${end}T12:00:00Z`) - Date.parse(`${start}T12:00:00Z`)) / 86400000 + 1,
        )
      : 0;
  const capacityHours = dayCount * 24 * filteredRooms.length;
  const activeDay = days.includes(selectedDay) ? selectedDay : '';
  const detailRows = activeDay
    ? rows.filter((booking) => dateKey(booking.startsAt) === activeDay)
    : rows;

  function exportReport(format: 'csv' | 'json') {
    if (format === 'json') {
      downloadJson('bookit-analytics.json', {
        filters: { ...range, type, roomId, selectedDay: activeDay },
        bookings: detailRows,
        totals: {
          bookings: rows.length,
          cancellations,
          bookedHours,
          estimatedCapacityHours: capacityHours,
        },
      });
    } else {
      downloadCsv(
        'bookit-analytics.csv',
        ['id', 'roomId', 'startsAt', 'endsAt', 'status'],
        detailRows.map((booking) => [
          booking.id,
          booking.roomId,
          booking.startsAt,
          booking.endsAt,
          booking.status,
        ]),
      );
    }
  }

  async function refresh() {
    if (busy || !onRefresh) {
      return;
    }
    setBusy(true);
    setActionError('');
    try {
      await onRefresh();
    } catch {
      setActionError(text.actionError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminLayout
      activePage="analytics"
      {...page}
      language={language}
      onLanguageChange={setLanguage}
      title={text.analytics}
      description={text.analyticsDescription}
      preview={page.preview ?? reservations === undefined}
      actionError={actionError}
      actions={
        onRefresh && (
          <Button variant="outline-secondary" loading={busy} onClick={refresh}>
            {text.refresh}
          </Button>
        )
      }
    >
      <Card className="filters-card">
        <div className="row g-3">
          <div className="col-12 col-lg-6">
            <fieldset>
              <legend className="fs-6">{text.date}</legend>
              <div className="row g-3">
                <div className="col-sm-6">
                  <Input
                    id="analytics-start"
                    label={text.from}
                    type="date"
                    value={range.start}
                    onChange={(event) => {
                      const start = event.target.value;
                      setRange({
                        start,
                        end: range.end && start > range.end ? '' : range.end,
                      });
                      setSelectedDay('');
                    }}
                  />
                </div>
                <div className="col-sm-6">
                  <Input
                    id="analytics-end"
                    label={text.to}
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
                    }}
                  />
                </div>
              </div>
            </fieldset>
          </div>
          <div className="col-6 col-lg-3">
            <Select
              id="analytics-type"
              label={text.type}
              value={type}
              onChange={(event) => {
                setType(event.target.value);
                setRoomId('');
                setSelectedDay('');
              }}
            >
              <option value="">{text.allTypes}</option>
              <option value="study">{text.study}</option>
              <option value="meeting">{text.meeting}</option>
            </Select>
          </div>
          <div className="col-6 col-lg-3">
            <Select
              id="analytics-room"
              label={text.room}
              value={roomId}
              onChange={(event) => {
                setRoomId(event.target.value);
                setSelectedDay('');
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
            disabled={invalidRange || rows.length === 0}
            onClick={() => exportReport('csv')}
          >
            {text.exportCsv}
          </Button>
          <Button
            variant="outline-secondary"
            disabled={invalidRange || rows.length === 0}
            onClick={() => exportReport('json')}
          >
            {text.exportJson}
          </Button>
        </div>
      </Card>
      {invalidRange && <Alert variant="warning" role="alert">{text.dateError}</Alert>}
      <div className="row g-3 mb-3 overview-metrics">
        <div className="col-12 col-md-6 col-xl-3">
          <StatCard
            label={text.reservations}
            value={number.format(rows.length)}
            hint={text.selectedRange}
          />
        </div>
        <div className="col-12 col-md-6 col-xl-3">
          <StatCard
            label={text.cancellations}
            value={number.format(cancellations)}
            hint={percent.format(rows.length ? cancellations / rows.length : 0)}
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
          <StatCard
            label={text.occupancy}
            value={capacityHours ? percent.format(bookedHours / capacityHours) : '—'}
            hint={text.occupancyHint}
          />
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
              onSelect={(index) => setSelectedDay(daily[index].date)}
            />
          </Card>
        </div>
        <div className="col-12 col-lg-4">
          <Card className="h-100">
            <h2 className="h6 mb-4">{text.roomUsage}</h2>
            {filteredRooms.length === 0 ? (
              <EmptyState title={text.noActivity} />
            ) : (
              filteredRooms.map((room) => {
                const roomHours = hoursPerRoom[room.id] ?? 0;
                const ratio = dayCount ? roomHours / (dayCount * 24) : 0;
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
          onChange={(event) => setSelectedDay(event.target.value)}
        >
          <option value="">{text.allDates}</option>
          {daily.map((item) => (
            <option key={item.date} value={item.date}>
              {formatDate(item.date, language)}
            </option>
          ))}
        </Select>
        <h2 className="h6 mt-3">
          {activeDay
            ? `${text.selectedDay}: ${formatDate(activeDay, language)}`
            : text.reservations}
        </h2>
        <Table
          caption={text.reservations}
          rows={detailRows}
          getRowKey={(booking) => booking.id}
          emptyMessage={text.noResults}
          columns={[
            {
              key: 'id',
              header: text.reservations,
              render: (booking) => booking.id,
            },
            {
              key: 'room',
              header: text.room,
              render: (booking) => rooms.find((room) => room.id === booking.roomId)?.name ?? '—',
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
          ]}
        />
      </Card>
      <p className="small text-secondary mt-3">{text.snapshot}</p>
    </AdminLayout>
  );
}
