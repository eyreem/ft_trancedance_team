import { BarChart, Card, EmptyState, ProgressBar, StatCard, StatusBadge, statusTone, Table } from '../../../components';
import { userActivityText } from '../../../i18n/admin/userActivity';
import AdminLayout, { type PageProps } from '../AdminLayout';
import When from '../ui/When';
import { useUserActivity, type UserActivityProps } from './useUserActivity';
import { useUserRecord } from './useUsers';


export default function UserActivity({ language }: PageProps) {
  const { userId, api, record } = useUserRecord();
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
  return <UserActivityContent key={userId ?? 'new'} user={record} language={language} />;
}

function UserActivityContent(properties: UserActivityProps) {
  const page = useUserActivity(properties);
  const { text, language, user } = page;

  return (
    <AdminLayout
      language={language}
      back
      activePage="users"
      loading={(page.api.loading && !page.api.data) || (page.activity.loading && !page.activity.data)}
      error={page.api.error || page.activity.error}
      onRetry={() => {
        page.api.reload();
        page.activity.reload();
      }}
      title={`${user.name} · ${text.activity}`}
      description={text.activityDescription}
    >
      <div className="admin-stats has-3">
        <StatCard label={text.completedSessions} value={page.number.format(page.completed.length)} hint={text.last30Days} />
        <StatCard label={text.cancellationRate} value={page.percent.format(page.cancellationRate)} hint={text.currentWeek} />
        <StatCard label={text.upcomingCount} value={page.number.format(page.upcoming)} />
      </div>
      {page.bookings.length === 0 ? (
        <Card>
          <EmptyState icon="activity" title={text.noActivity} />
        </Card>
      ) : (
        <>
          <div className="admin-split is-stretch">
            <Card>
              <BarChart title={text.weeklyPattern} items={page.weeks} activeIndex={3} formatValue={(value) => page.number.format(value)} />
            </Card>
            <Card title={text.preferredRoomType}>
              {page.used.length === 0 ? (
                <EmptyState icon="door-closed" title={text.noActivity} />
              ) : (
                <div className="bookit-meters">
                  {page.preferred.map((item) => (
                    <ProgressBar
                      key={item.label}
                      label={item.label}
                      value={(item.value / page.used.length) * 100}
                      text={page.percent.format(item.value / page.used.length)}
                    />
                  ))}
                </div>
              )}
            </Card>
          </div>
          <Card flush title={text.recentActivity}>
            {page.sortedBookings.length === 0 ? (
              <EmptyState icon="search" title={text.noActivity} />
            ) : (
              <Table caption={text.recentActivity} columns={[{ label: text.room, className: 'is-main' }, { label: text.start }, { label: text.status }]}>
                {page.sortedBookings.map((booking) => {
                  const state = booking.status === 'confirmed' && Date.parse(booking.endsAt) <= page.now ? 'completed' : booking.status;
                  return (
                    <tr key={booking.id} role="row">
                      <td role="cell" className="is-main" data-label={text.room}>
                        <strong>
                          <bdi>{booking.room.name}</bdi>
                        </strong>
                      </td>
                      <td role="cell" data-label={text.start}>
                        <When start={booking.startsAt} end={booking.endsAt} language={language} />
                      </td>
                      <td role="cell" data-label={text.status}>
                        <StatusBadge tone={statusTone[state]}>{text[state]}</StatusBadge>
                      </td>
                    </tr>
                  );
                })}
              </Table>
            )}
          </Card>
        </>
      )}
    </AdminLayout>
  );
}
