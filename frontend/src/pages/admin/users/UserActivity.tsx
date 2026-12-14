import { useParams } from 'react-router';
import { BarChart, Card, EmptyState, ProgressBar, StatCard } from '../../../components';
import { userActivityPath } from '../../../api/admin/analytics';
import { bookingsPath, getAllBookings, type ApiBooking } from '../../../api/admin/reservations';
import { getUser, type AdminUser } from '../../../api/admin/users';
import type { PersonalAnalytics } from '../../../api/student';
import { engagementText } from '../../../language/translations/studentEngagement';
import { userActivityText } from '../../../language/translations/admin/userActivity';
import { locales, type Language } from '../../../language/languages';
import { campusMidnight, campusMonday, campusTimezone } from '../../../campusTime';
import { toStudentActivity } from '../../student/studentAdapters';
import { formatDay, useNow } from '../adminHelpers';
import ContentPage, { type PageProps } from '../components/ContentPage';
import { useAdminData } from '../useAdminData';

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
  const labels = engagementText[language];
  const now = useNow();
  const number = new Intl.NumberFormat(locales[language], { maximumFractionDigits: 1 });
  const percent = new Intl.NumberFormat(locales[language], { style: 'percent', maximumFractionDigits: 0 });

  const monday = campusMonday(now);
  const week = new URLSearchParams({ from: campusMidnight(monday), to: campusMidnight(monday, 7) });
  const reportRequest = useAdminData<PersonalAnalytics>(`${userActivityPath(user.id)}?${week}`);
  const bookingsRequest = useAdminData<ApiBooking[]>(bookingsPath(new URLSearchParams({ userId: user.id })), getAllBookings);
  const bookings = bookingsRequest.data ?? [];
  const data = reportRequest.data && toStudentActivity(reportRequest.data, bookings, new Date(now).toISOString());
  const upcomingCount = bookings.filter(
    (booking) => booking.status === 'confirmed' && Date.parse(booking.startsAt) > now,
  ).length;
  const roomTypeTotal = data?.preferredRoomTypes.reduce((sum, item) => sum + item.count, 0) ?? 0;
  const eventText = { booked: labels.activityBooked, completed: labels.activityCompleted, cancelled: labels.activityCancelled };

  function reloadAll() {
    reportRequest.reload();
    bookingsRequest.reload();
  }

  function showActivity(data: ReturnType<typeof toStudentActivity>) {
    return (
      <>
        <div className="admin-stats">
          <StatCard label={labels.completedSessions} value={number.format(data.completedSessions)} />
          <StatCard label={labels.reservedHours} value={number.format(data.reservedHours)} />
          <StatCard label={labels.upcomingBookings} value={number.format(upcomingCount)} hint={labels.allUpcoming} />
          <StatCard
            label={labels.cancellationRate}
            value={percent.format(data.cancellationRate)}
            hint={labels.cancellationRateHint
              .replace('{cancelled}', number.format(data.cancelled))
              .replace('{total}', number.format(data.bookings))}
          />
        </div>
        <div className="admin-split">
          <Card>
            {data.completedSessions ? (
              <BarChart
                title={labels.sessionsOverTime}
                badge={labels.currentWeek}
                items={data.sessionsOverTime.map((item) => ({ label: item.label[language], value: item.value }))}
                formatValue={(value) => number.format(value)}
              />
            ) : (
              <EmptyState icon="activity" title={labels.liveActivityEmpty} />
            )}
          </Card>
          <Card title={labels.preferredSpaces}>
            {roomTypeTotal ? (
              <div className="bookit-meters">
                {data.preferredRoomTypes.map((item) => (
                  <ProgressBar
                    key={item.type}
                    label={item.type === 'study' ? labels.studyRooms : labels.meetingRooms}
                    value={(item.count / roomTypeTotal) * 100}
                    text={percent.format(item.count / roomTypeTotal)}
                  />
                ))}
              </div>
            ) : (
              <EmptyState icon="door-closed" title={labels.liveActivityEmpty} />
            )}
          </Card>
        </div>
        <Card title={labels.recentActivity}>
          {data.recentActivity.length ? (
            <ul className="list-unstyled p-0 m-0" role="list">
              {data.recentActivity.map((item) => (
                <li key={item.id} className="d-flex flex-wrap justify-content-between gap-2 py-2 border-top">
                  <span><bdi>{eventText[item.kind].replace('{room}', item.room.name[language])}</bdi></span>
                  <time className="small text-body-secondary" dateTime={item.occurredAt} title={campusTimezone}>
                    {formatDay(item.occurredAt, language)}
                  </time>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon="activity" title={labels.liveActivityEmpty} />
          )}
        </Card>
      </>
    );
  }

  const isEmpty = data && !data.bookings && !upcomingCount && !data.recentActivity.length;

  return (
    <ContentPage
      language={language}
      back
      activePage="users"
      loading={reportRequest.isFirstLoad || bookingsRequest.isFirstLoad}
      error={reportRequest.error || bookingsRequest.error}
      onRetry={reloadAll}
      title={`${user.name} · ${text.activity}`}
      description={text.activityDescription}
    >
      {isEmpty ? (
        <Card><EmptyState icon="activity" title={labels.liveActivityEmpty} /></Card>
      ) : data && showActivity(data)}
    </ContentPage>
  );
}
