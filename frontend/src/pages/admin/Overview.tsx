import { Link } from 'react-router';
import { overviewText } from '../../i18n/admin/overview';
import { locales } from '../../i18n/languages';
import AdminLayout, { type PageProps } from './AdminLayout';
import { dateKey, campusMidnight as midnight } from './adminHelpers';
import type { OverviewData } from './adminData';
import { apiRequest, useAdminData } from './adminApi';
import Chart from './ui/Chart';
import Empty from './ui/Empty';
import Panel from './ui/Panel';
import Stats from './ui/Stats';

const timezone = 'Africa/Casablanca';

type Room = { active: boolean };
type User = { id: string; name: string; email: string; role: string; status: string };
type Booking = {
  id: string;
  userId: string | null;
  startsAt: string;
  endsAt: string;
  room: { name: string };
};

async function loadOverview(_path: string, options: RequestInit = {}): Promise<OverviewData> {
  const now = new Date();
  const today = dateKey(now.toISOString());
  const monday = new Date(`${today}T12:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));

  const days = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(monday);
    day.setUTCDate(day.getUTCDate() + index);
    return day.toISOString().slice(0, 10);
  });
  const nextMonday = new Date(monday);
  nextMonday.setUTCDate(nextMonday.getUTCDate() + 7);
  const query = new URLSearchParams({
    from: midnight(days[0]),
    to: midnight(nextMonday.toISOString().slice(0, 10)),
  });

  const [roomData, userData, reportData, bookingData] = await Promise.all([
    apiRequest<Room[]>('rooms', options),
    apiRequest<{ users: User[] }>('admin/users', options),
    apiRequest<{ daily: { date: string; bookings: number }[] }>(`analytics/campus?${query}`, options),
    apiRequest<{ items: Booking[] }>('bookings?period=upcoming&status=confirmed&pageSize=5', options),
  ]);
  const rooms: Room[] = roomData;
  const users: User[] = userData.users;
  const daily: { date: string; bookings: number }[] = reportData.daily;
  const bookings: Booking[] = bookingData.items;
  const students = users.filter((user) => user.role === 'STUDENT');

  return {
    date: now.toISOString(),
    todayBookings: daily.find((day) => day.date === today)?.bookings ?? 0,
    activeRooms: rooms.filter((room) => room.active).length,
    inactiveRooms: rooms.filter((room) => !room.active).length,
    approvedStudents: students.filter((user) => user.status === 'APPROVED').length,
    pendingApplications: students.filter((user) => user.status === 'PENDING').length,
    dailyBookings: days.map((day) => ({
      date: `${day}T12:00:00Z`,
      value: daily.find((item) => item.date === day)?.bookings ?? 0,
    })),
    sessions: bookings.map((booking) => {
      const user = users.find((user) => user.id === booking.userId);
      return {
        id: booking.id,
        room: booking.room.name,
        student: user ? user.name || user.email : booking.userId ? '—' : '',
        startsAt: booking.startsAt,
        endsAt: booking.endsAt,
      };
    }),
  };
}

export default function Overview({ language }: PageProps) {
  const text = overviewText[language];
  const api = useAdminData<OverviewData>('analytics/campus', loadOverview);
  const summary = api.data;

  if (!summary) {
    return (
      <AdminLayout
        language={language}
        activePage="overview"
        title={text.pageTitle}
        loading={api.loading}
        loadingLabel={text.loading}
        error={api.error}
        errorTitle={text.errorTitle}
        onRetry={api.reload}
      />
    );
  }

  const locale = locales[language];
  const number = new Intl.NumberFormat(locale);
  const date = new Intl.DateTimeFormat(locale, {
    timeZone: timezone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const day = new Intl.DateTimeFormat(locale, {
    timeZone: timezone,
    weekday: 'short',
  });
  const shortDate = new Intl.DateTimeFormat(locale, {
    timeZone: timezone,
    day: 'numeric',
    month: 'short',
  });
  const time = new Intl.DateTimeFormat(locale, {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const countText = (message: string, count: number) =>
    message.replace('{count}', number.format(count));
  const metrics = [
    {
      id: 'bookings',
      to: '/admin/reservations',
      label: text.todayBookings,
      value: number.format(summary.todayBookings),
      hint: text.bookingsHint,
    },
    {
      id: 'rooms',
      to: '/admin/rooms',
      label: text.activeRooms,
      value: number.format(summary.activeRooms),
      hint: countText(text.inactiveHint, summary.inactiveRooms),
    },
    {
      id: 'students',
      to: '/admin/users',
      label: text.approvedStudents,
      value: number.format(summary.approvedStudents),
      hint: text.approvedHint,
    },
    {
      id: 'pending',
      to: '/admin/applications',
      label: text.pendingRequests,
      value: number.format(summary.pendingApplications),
      hint: text.pendingHint,
    },
  ];
  const firstDay = summary.dailyBookings[0];
  const lastDay = summary.dailyBookings.at(-1);

  let period = '';
  if (firstDay && lastDay) {
    const start = shortDate.format(new Date(firstDay.date));
    const end = shortDate.format(new Date(lastDay.date));
    period = `${start} – ${end}`;
  }
  const description = [date.format(new Date(summary.date)), text.allRooms, period]
    .filter(Boolean)
    .join(' · ');
  const currentDayIndex = summary.dailyBookings.findIndex(
    (item) => dateKey(item.date) === dateKey(summary.date),
  );
  const waiting = summary.pendingApplications > 0;

  return (
    <AdminLayout language={language} activePage="overview" title={text.pageTitle} description={description}>
      <section className={waiting ? 'admin-decision' : 'admin-decision is-clear'}>
        <span className={waiting ? 'admin-tile is-primary' : 'admin-tile is-success'}>
          <i className={waiting ? 'bi bi-person-check' : 'bi bi-check-lg'} aria-hidden="true" />
        </span>
        <div className="admin-decision-text">
          <h2>{waiting ? countText(text.pendingMessage, summary.pendingApplications) : text.noPending}</h2>
          {waiting && <p>{text.operations}</p>}
        </div>
        {waiting && (
          <Link className="btn btn-primary" to="/admin/applications">{text.reviewRequests}</Link>
        )}
      </section>

      <Stats items={metrics} />

      <div className="admin-split is-stretch">
        <Panel>
          <Chart
            title={text.activity}
            emptyMessage={text.noActivity}
            formatValue={(value) => number.format(value)}
            activeIndex={currentDayIndex < 0 ? undefined : currentDayIndex}
            items={summary.dailyBookings.map((item) => ({
              label: day.format(new Date(item.date)),
              value: item.value,
            }))}
          />
        </Panel>
        <Panel title={text.upcoming}>
          {summary.sessions.length === 0 ? (
            <Empty icon="calendar-event" title={text.noSessions} description={text.noSessionsHint} />
          ) : (
            <ol className="admin-timeline" role="list">
              {summary.sessions.map((session) => (
                <li key={session.id}>
                  <time dateTime={session.startsAt}>
                    <strong dir="ltr">{time.format(new Date(session.startsAt))}</strong>
                    <span>{shortDate.format(new Date(session.startsAt))}</span>
                  </time>
                  <Link to={`/admin/reservations?bookingId=${encodeURIComponent(session.id)}`}>
                    <strong><bdi>{session.room}</bdi></strong>
                    <span>
                      <bdi>{session.student || text.apiBooking}</bdi>
                      {dateKey(session.startsAt) !== dateKey(session.endsAt) && ` · ${text.nextDay}`}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>
    </AdminLayout>
  );
}
