import {
  Alert,
  BarChart,
  Button,
  Card,
  EmptyState,
  Icon,
  PageHeader,
  Spinner,
  StatCard,
} from '../../components';
import { overviewLocales, overviewText, type OverviewLanguage } from '../../i18n/overview';

const timezone = 'Africa/Casablanca';

export type OverviewData = {
  date: string;
  todayBookings: number;
  activeRooms: number;
  maintenanceRooms: number;
  approvedStudents: number;
  approvedThisWeek: number;
  pendingApplications: number;
  dailyBookings: { date: string; value: number }[];
  sessions: { id: string; room: string; student: string; startsAt: string; endsAt: string }[];
};

type OverviewProps = {
  language?: OverviewLanguage;
  data: OverviewData;
  loading?: boolean;
  error?: string;
  preview?: boolean;
  onRetry?: () => void;
  onReviewRequests?: () => void;
};

export default function Overview({
  language = 'en',
  data: summary,
  loading = false,
  error,
  preview = false,
  onRetry,
  onReviewRequests,
}: OverviewProps) {
  const text = overviewText[language];
  const locale = overviewLocales[language];
  const number = new Intl.NumberFormat(locale);
  const date = new Intl.DateTimeFormat(locale, {
    timeZone: timezone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const day = new Intl.DateTimeFormat(locale, { timeZone: timezone, weekday: 'short' });
  const shortDate = new Intl.DateTimeFormat(locale, {
    timeZone: timezone,
    day: 'numeric',
    month: 'short',
  });
  const calendarDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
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
      label: text.todayBookings,
      value: summary.todayBookings,
      hint: text.bookingsHint,
    },
    {
      id: 'rooms',
      label: text.activeRooms,
      value: summary.activeRooms,
      hint: countText(text.maintenanceHint, summary.maintenanceRooms),
    },
    {
      id: 'students',
      label: text.approvedStudents,
      value: summary.approvedStudents,
      hint: countText(text.approvedHint, summary.approvedThisWeek),
    },
    {
      id: 'pending',
      label: text.pendingRequests,
      value: summary.pendingApplications,
      hint: text.pendingHint,
    },
  ];
  const firstDay = summary.dailyBookings[0];
  const lastDay = summary.dailyBookings.at(-1);

  const period =
    firstDay && lastDay
      ? `${shortDate.format(new Date(firstDay.date))} – ${shortDate.format(new Date(lastDay.date))}`
      : '';
  const description = [date.format(new Date(summary.date)), text.allRooms, period]
    .filter(Boolean)
    .join(' · ');
  const currentDayIndex = summary.dailyBookings.findIndex(
    (item) =>
      calendarDate.format(new Date(item.date)) === calendarDate.format(new Date(summary.date)),
  );

  return (
    <section id="overview" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <PageHeader title={text.pageTitle} description={description} />

      {loading ? (
        <Card>
          <Spinner label={text.loading} />
        </Card>
      ) : error ? (
        <Alert variant="danger">
          <h2 className="h6">{text.errorTitle}</h2>
          <p className="mb-0">{error}</p>
          {onRetry && (
            <Button variant="secondary" className="mt-3" onClick={onRetry}>
              {text.retry}
            </Button>
          )}
        </Alert>
      ) : (
        <>
          <Card className="card-dark overview-banner">
            <div className="d-flex flex-column flex-xl-row align-items-xl-center justify-content-between gap-3">
              <div className="d-flex align-items-center gap-3">
                <Icon name="people" size={24} />
                <div>
                  <p className="fw-semibold mb-0">
                    {summary.pendingApplications > 0
                      ? countText(text.pendingMessage, summary.pendingApplications)
                      : text.noPending}
                  </p>
                  <small>{text.operations}</small>
                </div>
              </div>
              <div>
                <Button
                  disabled={!onReviewRequests || summary.pendingApplications === 0}
                  onClick={onReviewRequests}
                >
                  {text.reviewRequests}
                </Button>
                {!onReviewRequests && (
                  <p className="small opacity-75 mb-0 mt-2">{text.reviewUnavailable}</p>
                )}
              </div>
            </div>
          </Card>

          <div className="row g-3 mt-1 overview-metrics">
            {metrics.map((metric) => (
              <div className="col-12 col-md-6 col-xl-3" key={metric.id}>
                <StatCard
                  label={metric.label}
                  value={number.format(metric.value)}
                  hint={metric.hint}
                />
              </div>
            ))}
          </div>

          <div className="row g-3 mt-1">
            <div className="col-12 col-lg-7">
              <Card className="h-100">
                <BarChart
                  title={text.activity}
                  badge={preview ? text.preview : undefined}
                  emptyMessage={text.noActivity}
                  formatValue={(value) => number.format(value)}
                  highlightIndex={currentDayIndex < 0 ? undefined : currentDayIndex}
                  items={summary.dailyBookings.map((item) => ({
                    label: day.format(new Date(item.date)),
                    value: item.value,
                  }))}
                />
              </Card>
            </div>
            <div className="col-12 col-lg-5">
              <Card className="h-100">
                <h2 className="h6 fw-semibold mb-2">{text.upcoming}</h2>
                {summary.sessions.length === 0 ? (
                  <EmptyState title={text.noSessions} description={text.noSessionsHint} />
                ) : (
                  <ul className="list-unstyled mb-0">
                    {summary.sessions.map((session, index) => (
                      <li
                        key={session.id}
                        className={`d-flex align-items-start gap-3 py-3 ${index < summary.sessions.length - 1 ? 'border-bottom' : ''}`}
                      >
                        <time
                          className="text-brand fw-semibold flex-shrink-0"
                          dateTime={session.startsAt}
                          dir="ltr"
                        >
                          {time.format(new Date(session.startsAt))}
                        </time>
                        <div>
                          <h3 className="h6 fw-semibold mb-1">{session.room}</h3>
                          <p className="small text-secondary mb-0">
                            <bdi>{session.student}</bdi>
                            {calendarDate.format(new Date(session.startsAt)) !==
                              calendarDate.format(new Date(session.endsAt)) && ` · ${text.nextDay}`}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>

          <p className="preview-note" role="status">
            <strong>{preview ? text.previewTitle : text.updatedTitle}</strong>
            {preview ? text.previewDescription : text.updatedDescription}
          </p>
        </>
      )}
    </section>
  );
}
