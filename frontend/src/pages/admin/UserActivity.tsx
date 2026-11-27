import { BarChart, Button, Card, EmptyState, ProgressBar, StatCard, Table } from '../../components';
import { userActivityText } from '../../i18n/admin/userActivity';
import { locales } from '../../i18n/languages';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import { useNow, formatDate } from './adminHelpers';
import type { AdminRoom, AdminUser, Reservation } from './adminData';
import { useAdminData, getAllBookings, toReservation, type ApiBooking } from './adminApi';

type UserActivityProps = PageProps & {
  user: AdminUser;
  reservations?: Reservation[];
  rooms?: AdminRoom[];
  onBack?: () => void;
};

export default function UserActivity(properties: UserActivityProps)
{
  const {
    language: providedLanguage,
    onLanguageChange,
    user,
    reservations,
    rooms,
    onBack,
    ...page
  } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = userActivityText[language];
  const now = useNow();
  const api = useAdminData<ApiBooking[]>(reservations === undefined ? `bookings?userId=${user.id}` : '', getAllBookings);
  const liveBookings = api.data ?? [];
  const roomList = rooms ?? liveBookings.map((booking) => booking.room);
  const number = new Intl.NumberFormat(locales[language]);
  const percent = new Intl.NumberFormat(locales[language], {
    style: 'percent',
    maximumFractionDigits: 1,
  });
  const bookings = (reservations ?? liveBookings.map((booking) => toReservation(booking, user.name)))
    .filter((booking) => booking.userId === user.id);
  const recent = bookings.filter((booking) =>
  {
    const startsAt = new Date(booking.startsAt).getTime();
    return startsAt >= now - 30 * 86400000 && startsAt <= now;
  });
  const completed = recent.filter((booking) => booking.status === 'completed');
  const cancellations = recent.filter((booking) => booking.status === 'cancelled').length;
  const upcoming = bookings.filter(
    (booking) => booking.status === 'confirmed' && new Date(booking.startsAt).getTime() > now,
  ).length;
  const weeks = Array.from({ length: 4 }, (_, index) =>
  {
    const start = now - (4 - index) * 7 * 86400000;
    const end = start + 7 * 86400000;
    return {
      label: `${text.week} ${number.format(index + 1)}`,
      value: completed.filter((booking) =>
      {
        const time = new Date(booking.startsAt).getTime();
        return time >= start && time < end;
      }).length,
    };
  });
  const used = recent.filter((booking) => booking.status !== 'cancelled');
  const preferred = (['study', 'meeting'] as const).map((type) => ({
    label: text[type],
    value: used.filter((booking) => roomList.find((room) => room.id === booking.roomId)?.type === type)
      .length,
  }));

  const sortedBookings = [...bookings].sort((firstBooking, secondBooking) =>
    secondBooking.startsAt.localeCompare(firstBooking.startsAt),
  );

  let cancellationRate = 0;
  if (recent.length > 0) cancellationRate = cancellations / recent.length;

  return (
    <AdminLayout
      activePage="users"
      {...page}
      language={language}
      onLanguageChange={setLanguage}
      preview={false}
      loading={page.loading || api.loading}
      error={page.error || api.error}
      onRetry={api.reload}
      title={`${user.name} · ${text.activity}`}
      description={text.activityDescription}
      actions={
        <Button variant="outline-secondary" disabled={!onBack} onClick={onBack}>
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
            hint={text.last30Days}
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
              columns={[
                {
                  key: 'date',
                  header: text.start,
                  render: (booking) => formatDate(booking.startsAt, language),
                },
                {
                  key: 'room',
                  header: text.room,
                  render: (booking) =>
                  {
                    const room = roomList.find((room) => room.id === booking.roomId);
                    if (!room) return '—';
                    return room.name;
                  },
                },
                { key: 'status', header: text.status, render: (booking) => text[booking.status] },
              ]}
            />
          </Card>
        </>
      )}
    </AdminLayout>
  );
}
