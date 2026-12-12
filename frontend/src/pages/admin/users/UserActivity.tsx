import { useParams } from 'react-router';
import { BarChart, Card, EmptyState, ProgressBar, StatCard, StatusBadge, statusTone, Table, TableCell, TableRow } from '../../../components';
import { userActivityPath } from '../../../api/admin/analytics';
import { bookingsPath, getAllBookings, type ApiBooking } from '../../../api/admin/reservations';
import { getUser, type AdminUser } from '../../../api/admin/users';
import { userActivityText } from '../../../i18n/admin/userActivity';
import { locales, type Language } from '../../../i18n/languages';
import { useNow } from '../adminHelpers';
import ContentPage, { type PageProps } from '../ContentPage';
import When from '../ui/When';
import { useAdminData } from '../useAdminData';

const oneDay = 24 * 60 * 60 * 1000;

export default function UserActivity({ language }: PageProps) {
  const { userId } = useParams();
  const userRequest = useAdminData<AdminUser>(userId ?? '', getUser);
  const user = userRequest.data;

  if (!user) {
    return (
      <ContentPage
        language={language}
        back
        activePage="users"
        title={userActivityText[language].activity}
        loading={userRequest.isFirstLoad}
        error={userRequest.error || '404'}
        onRetry={userRequest.reload}
      />
    );
  }
  return <UserActivityContent key={user.id} user={user} language={language} />;
}

function UserActivityContent({ language, user }: { language: Language; user: AdminUser }) {
  const text = userActivityText[language];
  const now = useNow();
  const numberFormat = new Intl.NumberFormat(locales[language]);
  const percentFormat = new Intl.NumberFormat(locales[language], { style: 'percent', maximumFractionDigits: 1 });

  const bookingsRequest = useAdminData<ApiBooking[]>(bookingsPath(new URLSearchParams({ userId: user.id })), getAllBookings);
  const rateRequest = useAdminData<{ cancellationRate: number }>(userActivityPath(user.id));
  const bookings = bookingsRequest.data ?? [];
  const cancellationRate = rateRequest.data?.cancellationRate ?? 0;

  const recentBookings = bookings.filter((booking) => {
    const startsAt = new Date(booking.startsAt).getTime();
    return startsAt >= now - 30 * oneDay && startsAt <= now;
  });
  const completedBookings = recentBookings.filter(
    (booking) => booking.status === 'confirmed' && Date.parse(booking.endsAt) <= now,
  );
  const upcomingCount = bookings.filter(
    (booking) => booking.status === 'confirmed' && new Date(booking.startsAt).getTime() > now,
  ).length;
  const weeklyBars = Array.from({ length: 4 }, (_, index) => {
    const weekStart = now - (4 - index) * 7 * oneDay;
    const weekEnd = weekStart + 7 * oneDay;
    return {
      label: `${text.week} ${numberFormat.format(index + 1)}`,
      value: completedBookings.filter((booking) => {
        const startsAt = new Date(booking.startsAt).getTime();
        return startsAt >= weekStart && startsAt < weekEnd;
      }).length,
    };
  });
  const usedBookings = recentBookings.filter((booking) => booking.status === 'confirmed');
  const roomTypeShares = (['study', 'meeting'] as const).map((type) => ({
    label: text[type],
    value: usedBookings.filter((booking) => booking.roomType === type).length,
  }));
  const sortedBookings = [...bookings].sort((first, second) => second.startsAt.localeCompare(first.startsAt));

  return (
    <ContentPage
      language={language}
      back
      activePage="users"
      loading={bookingsRequest.isFirstLoad || rateRequest.isFirstLoad}
      error={bookingsRequest.error || rateRequest.error}
      onRetry={() => {
        bookingsRequest.reload();
        rateRequest.reload();
      }}
      title={`${user.name} · ${text.activity}`}
      description={text.activityDescription}
    >
      <div className="admin-stats">
        <StatCard label={text.completedSessions} value={numberFormat.format(completedBookings.length)} hint={text.last30Days} />
        <StatCard label={text.cancellationRate} value={percentFormat.format(cancellationRate)} hint={text.currentWeek} />
        <StatCard label={text.upcomingCount} value={numberFormat.format(upcomingCount)} />
      </div>
      {bookings.length === 0 ? (
        <Card>
          <EmptyState icon="activity" title={text.noActivity} />
        </Card>
      ) : (
        <>
          <div className="admin-split">
            <Card>
              <BarChart title={text.weeklyPattern} items={weeklyBars} activeIndex={3} formatValue={(value) => numberFormat.format(value)} />
            </Card>
            <Card title={text.preferredRoomType}>
              {usedBookings.length === 0 ? (
                <EmptyState icon="door-closed" title={text.noActivity} />
              ) : (
                <div className="bookit-meters">
                  {roomTypeShares.map((item) => (
                    <ProgressBar
                      key={item.label}
                      label={item.label}
                      value={(item.value / usedBookings.length) * 100}
                      text={percentFormat.format(item.value / usedBookings.length)}
                    />
                  ))}
                </div>
              )}
            </Card>
          </div>
          <Card flush title={text.recentActivity}>
            <Table caption={text.recentActivity} columns={[{ label: text.room, className: 'is-main' }, { label: text.start }, { label: text.status }]}>
              {sortedBookings.map((booking) => {
                const status = booking.status === 'confirmed' && Date.parse(booking.endsAt) <= now ? 'completed' : booking.status;
                return (
                  <TableRow key={booking.id}>
                    <TableCell label={text.room} kind="main">
                      <strong><bdi>{booking.room.name}</bdi></strong>
                    </TableCell>
                    <TableCell label={text.start}>
                      <When start={booking.startsAt} end={booking.endsAt} language={language} />
                    </TableCell>
                    <TableCell label={text.status}>
                      <StatusBadge tone={statusTone[status]}>{text[status]}</StatusBadge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </Table>
          </Card>
        </>
      )}
    </ContentPage>
  );
}
