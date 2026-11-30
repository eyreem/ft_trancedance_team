import { useNavigate, useParams } from 'react-router';
import {
  BarChart,
  Button,
  Card,
  EmptyState,
  ProgressBar,
  StatCard,
  Table,
  type TableColumn,
} from '../../components';
import { userActivityText } from '../../i18n/admin/userActivity';
import { locales } from '../../i18n/languages';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import { useNow, formatDate } from './adminHelpers';
import type { AdminUser } from './adminData';
import { useAdminData, getAllBookings, toAdminUser, type ApiUser, type ApiBooking } from './adminApi';

type UserActivityProps = PageProps & {
  user: AdminUser;
};

export default function UserActivity() {
  const { userId } = useParams();
  const { language, setLanguage } = useLanguage();
  const api = useAdminData<{ users: ApiUser[] }>(userId ? 'admin/users' : '');
  const record = api.data?.users.find((item) => item.id === userId);
  if (api.error || !record) {
    return (
      <AdminLayout
        activePage="users"
        language={language}
        onLanguageChange={setLanguage}
        title={userActivityText[language].activity}
        loading={api.loading && !api.data}
        error={api.loading && !api.data ? undefined : api.error || '404'}
        onRetry={api.reload}>
        {null}
      </AdminLayout>
    );
  }
  return (
    <UserActivityContent
      key={userId ?? 'new'}
      user={toAdminUser(record)}
      language={language}
      onLanguageChange={setLanguage}
    />
  );
}

function UserActivityContent(properties: UserActivityProps) {
  const { language, onLanguageChange, user } = properties;
  const navigate = useNavigate();
  const onBack = () => navigate('/admin/users');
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

  const columns: TableColumn<ApiBooking>[] = [
    {
      key: 'date',
      header: text.start,
      render: (booking) => formatDate(booking.startsAt, language),
    },
    {
      key: 'room',
      header: text.room,
      render: (booking) => booking.room.name,
    },
    {
      key: 'status', header: text.status,
      render: (booking) => booking.status === 'confirmed' && Date.parse(booking.endsAt) <= now
        ? text.completed : text[booking.status],
    },
  ];

  return (
    <AdminLayout
      activePage="users"
      language={language}
      onLanguageChange={onLanguageChange}
      loading={api.loading || activity.loading}
      error={api.error || activity.error}
      onRetry={() => {
        api.reload();
        activity.reload();
      }}
      title={`${user.name} · ${text.activity}`}
      description={text.activityDescription}
      actions={
        <Button variant="outline-secondary" onClick={onBack}>
          {text.cancel}
        </Button>
      }
    >
      <div className="row g-3 mb-3">
        <div className="col-12 col-md-4">
          <StatCard
            label={text.completedSessions}
            value={number.format(completed.length)}
            hint={text.last30Days}
          />
        </div>
        <div className="col-12 col-md-4">
          <StatCard
            label={text.cancellationRate}
            value={percent.format(cancellationRate)}
            hint={text.currentWeek}
          />
        </div>
        <div className="col-12 col-md-4">
          <StatCard label={text.upcomingCount} value={number.format(upcoming)} />
        </div>
      </div>
      {bookings.length === 0 ? (
        <Card>
          <EmptyState title={text.noActivity} />
        </Card>
      ) : (
        <>
          <div className="row g-3 mb-3">
            <div className="col-12 col-lg-8">
              <Card className="h-100">
                <BarChart
                  title={text.weeklyPattern}
                  items={weeks}
                  activeIndex={3}
                  formatValue={(value) => number.format(value)}
                />
              </Card>
            </div>
            <div className="col-12 col-lg-4">
              <Card className="h-100">
                <h2 className="h6 mb-4">{text.preferredRoomType}</h2>
                {used.length === 0 ? (
                  <EmptyState title={text.noActivity} />
                ) : (
                  preferred.map((item) => (
                    <div className="utilization-item" key={item.label}>
                      <ProgressBar
                        label={`${item.label} · ${percent.format(item.value / used.length)}`}
                        value={(item.value / used.length) * 100}
                        showValue={false}
                      />
                    </div>
                  ))
                )}
              </Card>
            </div>
          </div>
          <Card>
            <h2 className="h6 mb-3">{text.recentActivity}</h2>
            <Table
              caption={text.recentActivity}
              rows={sortedBookings}
              getRowKey={(booking) => booking.id}
              columns={columns}
            />
          </Card>
        </>
      )}
    </AdminLayout>
  );
}
