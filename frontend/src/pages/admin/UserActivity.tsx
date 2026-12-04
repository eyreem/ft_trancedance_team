import { useParams } from 'react-router';
import { userActivityText } from '../../i18n/admin/userActivity';
import { locales } from '../../i18n/languages';
import { useAdminData, getAllBookings, toAdminUser, type ApiUser, type ApiBooking } from './adminApi';
import type { AdminUser } from './adminData';
import { useNow } from './adminHelpers';
import AdminLayout, { type PageProps } from './AdminLayout';
import BarChart from '../../components/BarChart';
import EmptyState from '../../components/EmptyState';
import ProgressBar from '../../components/ProgressBar';
import Card from '../../components/Card';
import StatCard from '../../components/StatCard';
import When from './ui/When';

type UserActivityProps = PageProps & {
  user: AdminUser;
};

const statusTones = {
  pending: 'warning',
  rejected: 'danger',
  confirmed: 'success',
  cancelled: 'secondary',
  completed: 'secondary',
} as const;

export default function UserActivity({ language }: PageProps) {
  const { userId } = useParams();
  const api = useAdminData<{ users: ApiUser[] }>(userId ? 'admin/users' : '');
  const record = api.data?.users.find((item) => item.id === userId);
  if (api.error || !record) {
    return (
      <AdminLayout
        language={language}
        back
        activePage="users"
        title={userActivityText[language].activity}
        loading={api.loading && !api.data}
        error={api.loading && !api.data ? undefined : api.error || '404'}
        onRetry={api.reload}
      />
    );
  }
  return <UserActivityContent key={userId ?? 'new'} user={toAdminUser(record)} language={language} />;
}

function UserActivityContent(properties: UserActivityProps) {
  const { language, user } = properties;
  const text = userActivityText[language];
  const now = useNow();
  const api = useAdminData<ApiBooking[]>(`bookings?userId=${user.id}`, getAllBookings);
  const activity = useAdminData<{ cancellationRate: number }>(`analytics/users/${user.id}`);
  const bookings = api.data ?? [];
  const number = new Intl.NumberFormat(locales[language]);
  const percent = new Intl.NumberFormat(locales[language], {
    style: 'percent',
    maximumFractionDigits: 1,
  });
  const recent = bookings.filter((booking) => {
    const startsAt = new Date(booking.startsAt).getTime();
    return startsAt >= now - 30 * 86400000 && startsAt <= now;
  });
  const completed = recent.filter((booking) =>
    booking.status === 'confirmed' && Date.parse(booking.endsAt) <= now);
  const upcoming = bookings.filter(
    (booking) => booking.status === 'confirmed' && new Date(booking.startsAt).getTime() > now,
  ).length;
  const weeks = Array.from({ length: 4 }, (_, index) => {
    const start = now - (4 - index) * 7 * 86400000;
    const end = start + 7 * 86400000;
    return {
      label: `${text.week} ${number.format(index + 1)}`,
      value: completed.filter((booking) => {
        const time = new Date(booking.startsAt).getTime();
        return time >= start && time < end;
      }).length,
    };
  });
  const used = recent.filter((booking) => booking.status === 'confirmed');
  const preferred = (['study', 'meeting'] as const).map((type) => ({
    label: text[type],
    value: used.filter(
      (booking) => booking.roomType === type,
    ).length,
  }));

  const sortedBookings = [...bookings].sort((firstBooking, secondBooking) =>
    secondBooking.startsAt.localeCompare(firstBooking.startsAt),
  );

  const cancellationRate = activity.data?.cancellationRate ?? 0;

  return (
    <AdminLayout
      language={language}
      back
      activePage="users"
      loading={(api.loading && !api.data) || (activity.loading && !activity.data)}
      error={api.error || activity.error}
      onRetry={() => {
        api.reload();
        activity.reload();
      }}
      title={`${user.name} · ${text.activity}`}
      description={text.activityDescription}
    >
      <div className="admin-stats has-3">
        <StatCard label={text.completedSessions} value={number.format(completed.length)} hint={text.last30Days} />
        <StatCard label={text.cancellationRate} value={percent.format(cancellationRate)} hint={text.currentWeek} />
        <StatCard label={text.upcomingCount} value={number.format(upcoming)} />
      </div>
      {bookings.length === 0 ? (
        <Card>
          <EmptyState icon="activity" title={text.noActivity} />
        </Card>
      ) : (
        <>
          <div className="admin-split is-stretch">
            <Card>
              <BarChart
                title={text.weeklyPattern}
                items={weeks}
                activeIndex={3}
                formatValue={(value) => number.format(value)}
              />
            </Card>
            <Card title={text.preferredRoomType}>
              {used.length === 0 ? (
                <EmptyState icon="door-closed" title={text.noActivity} />
              ) : (
                <div className="bookit-meters">
                  {preferred.map((item) => (
                    <ProgressBar
                      key={item.label}
                      label={item.label}
                      value={item.value / used.length * 100}
                      text={percent.format(item.value / used.length)}
                    />
                  ))}
                </div>
              )}
            </Card>
          </div>
          <Card flush title={text.recentActivity}>
            {sortedBookings.length === 0 ? (
              <EmptyState icon="search" title={text.noActivity} />
            ) : (
              <div className="bookit-table-wrap">
                <table className="bookit-table" role="table">
                  <caption className="visually-hidden">{text.recentActivity}</caption>
                  <thead role="rowgroup">
                    <tr role="row">
                      <th role="columnheader" scope="col" className="is-main">{text.room}</th>
                      <th role="columnheader" scope="col">{text.start}</th>
                      <th role="columnheader" scope="col">{text.status}</th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {sortedBookings.map((booking) => {
                      const state = booking.status === 'confirmed' && Date.parse(booking.endsAt) <= now
                        ? 'completed' : booking.status;
                      return (
                        <tr key={booking.id} role="row">
                          <td role="cell" className="is-main" data-label={text.room}><strong><bdi>{booking.room.name}</bdi></strong></td>
                          <td role="cell" data-label={text.start}><When start={booking.startsAt} end={booking.endsAt} language={language} /></td>
                          <td role="cell" data-label={text.status}><span className={`badge bookit-status text-bg-${statusTones[state]}`}>{text[state]}</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </AdminLayout>
  );
}
