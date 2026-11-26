import { Alert, BarChart, Button, Card, EmptyState, ProgressBar, Spinner, StatCard } from '../../components';
import { engagementText } from '../../i18n/studentEngagement';
import { locales } from '../../i18n/languages';
import { useLanguage } from '../../i18n/useLanguage';
import StudentLayout from './StudentLayout';
import { activitySummary } from './engagementHelpers';
import { emptyStudentActivity, previewStudentActivity } from './studentData';
import type { StudentActivityData, StudentPageProps } from './studentTypes';

type MyActivityProps = StudentPageProps & {
  data?: StudentActivityData;
  upcomingBookings?: number;
};

export default function MyActivity(properties: MyActivityProps = {}) {
  const {
    language: providedLanguage,
    onLanguageChange,
    onNavigate,
    unreadNotifications,
    data = properties.preview ? previewStudentActivity : emptyStudentActivity,
    upcomingBookings = 0,
    loading = false,
    error,
    onRetry,
  } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = engagementText[language];
  const summary = activitySummary(data, upcomingBookings);
  const number = new Intl.NumberFormat(locales[language], { maximumFractionDigits: 1 });
  const percent = new Intl.NumberFormat(locales[language], {
    style: 'percent',
    maximumFractionDigits: 0,
  });
  const hasActivity =
    summary.completedSessions > 0 ||
    summary.upcomingBookings > 0 ||
    summary.cancelledPastBookings > 0 ||
    data.recentActivity.length > 0;

  return (
    <StudentLayout
      activePage="activity"
      language={language}
      onLanguageChange={setLanguage}
      onNavigate={onNavigate}
      unreadNotifications={unreadNotifications}
      preview={properties.preview}
    >
      <section className="student-activity" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
        <header className="student-page-header">
          <h1>{text.activityTitle}</h1>
          <p>{text.activitySubtitle}</p>
        </header>
        {properties.preview && <Alert variant="info">{text.previewActivity}</Alert>}
        {loading ? (
          <Card><Spinner label={properties.preview ? text.loadingActivity : text.liveLoadingActivity} /></Card>
        ) : error ? (
          <Alert variant="danger" role="alert"><strong>{text.activityError}</strong><p>{error}</p>{onRetry && <Button onClick={onRetry}>{text.retry}</Button>}</Alert>
        ) : !hasActivity ? (
          <Card><EmptyState title={properties.preview ? text.activityEmpty : text.liveActivityEmpty} description={text.activityEmptyHint} /></Card>
        ) : (
          <>
            <div className="student-activity-stats">
              <StatCard label={text.completedSessions} value={number.format(summary.completedSessions)} />
              <StatCard label={text.reservedHours} value={number.format(summary.reservedHours)} />
              <StatCard label={text.upcomingBookings} value={number.format(summary.upcomingBookings)} hint={text.upcomingLimit} />
              <StatCard
                label={text.cancellationRate}
                value={percent.format(summary.cancellationRate)}
                hint={text.cancellationRateHint
                  .replace('{cancelled}', number.format(summary.cancelledPastBookings))
                  .replace('{total}', number.format(summary.pastBookings))}
              />
            </div>
            <div className="student-activity-visuals">
              <Card>
                {data.sessionsOverTime.length && summary.completedSessions ? (
                  <BarChart
                    title={text.sessionsOverTime}
                    badge={text.lastFourWeeks}
                    items={data.sessionsOverTime.map((item) => ({
                      label: item.label[language],
                      value: Number.isFinite(item.value) ? Math.max(0, item.value) : 0,
                    }))}
                    formatValue={(value) => number.format(value)}
                    activeIndex={data.sessionsOverTime.length - 1}
                  />
                ) : (
                  <EmptyState title={properties.preview ? text.activityEmpty : text.liveActivityEmpty} />
                )}
              </Card>
              <Card className="student-preferred-spaces">
                <h2>{text.preferredSpaces}</h2>
                {data.preferredRoomTypes.length && summary.preferredTotal ? (
                  data.preferredRoomTypes.map((item) => {
                    const count = Number.isFinite(item.count) ? Math.max(0, item.count) : 0;
                    const ratio = summary.preferredTotal ? count / summary.preferredTotal : 0;
                    return (
                      <ProgressBar
                        key={item.type}
                        label={`${item.type === 'study' ? text.studyRooms : text.meetingRooms} · ${percent.format(ratio)}`}
                        value={ratio * 100}
                        showValue={false}
                      />
                    );
                  })
                ) : (
                  <EmptyState title={properties.preview ? text.activityEmpty : text.liveActivityEmpty} />
                )}
              </Card>
            </div>
            <Card className="student-recent-activity">
              <h2>{text.recentActivity}</h2>
              {data.recentActivity.length ? (
                <ul>
                  {data.recentActivity.map((item) => (
                    <li key={item.id}>
                      <span>
                        {text[item.kind === 'booked' ? 'activityBooked' : item.kind === 'completed' ? 'activityCompleted' : 'activityCancelled']
                          .replace('{room}', item.room.name[language])}
                      </span>
                      <time dateTime={item.occurredAt}>
                        {new Intl.DateTimeFormat(locales[language], {
                          timeZone: 'Africa/Casablanca',
                          day: 'numeric',
                          month: 'short',
                        }).format(new Date(properties.preview ? item.occurredAt + 'Z' : item.occurredAt))}
                      </time>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title={properties.preview ? text.activityEmpty : text.liveActivityEmpty} />
              )}
            </Card>
          </>
        )}
      </section>
    </StudentLayout>
  );
}
