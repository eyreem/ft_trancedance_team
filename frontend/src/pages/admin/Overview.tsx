import { BarChart, Button, Card, EmptyState, StatCard } from '../../components';
import { overviewText } from '../../i18n/admin/overview';
import { locales } from '../../i18n/languages';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import { dateKey } from './adminHelpers';
import { getOverviewPreviewData } from './adminData';
import type { OverviewData } from './adminData';

const timezone = 'Africa/Casablanca';

export type { OverviewData } from './adminData';

type OverviewProps = PageProps & {
  data?: OverviewData;
  onReviewRequests?: () => void;
};

export default function Overview(properties: OverviewProps = {})
{
  const {
    language: providedLanguage,
    onLanguageChange,
    data,
    onReviewRequests,
    ...page
  } = properties;

  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  // API missing (M4/M5): overview totals, weekly bookings and upcoming sessions.
  // Agree the endpoint and response before replacing this preview.
  let summary = data;
  if (!summary) summary = getOverviewPreviewData(language);

  let preview = page.preview;
  if (preview === undefined) preview = data === undefined;
  const text = overviewText[language];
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

  let bannerMessage = text.noPending;
  if (summary.pendingApplications > 0) {
    bannerMessage = countText(text.pendingMessage, summary.pendingApplications);
  }

  let noteTitle = text.updatedTitle;
  let noteDescription = text.updatedDescription;
  if (preview) {
    noteTitle = text.previewTitle;
    noteDescription = text.previewDescription;
  }

  return (
    <AdminLayout
      {...page}
      activePage="overview"
      language={language}
      onLanguageChange={setLanguage}
      pendingApplications={summary.pendingApplications}
      title={text.pageTitle}
      description={description}
      preview={preview}
      loadingLabel={text.loading}
      errorTitle={text.errorTitle}
      note={
        <p className="preview-note">
          <strong>{noteTitle}</strong>
          {noteDescription}
        </p>
      }
    >
      <div style={{ marginTop: 22 }}>
        <Card className="card-dark">
          <div className="d-flex flex-column flex-xl-row align-items-xl-center justify-content-between gap-3">
            <div className="d-flex align-items-center gap-3">
              <i className="bi bi-people" style={{ fontSize: 24 }} aria-hidden="true" />
              <div>
                <p className="fw-semibold fs-6 mb-0">{bannerMessage}</p>
                <small
                  className="d-block mt-1"
                  style={{ color: 'var(--color-sidebar-text)', fontSize: 12 }}
                >
                  {text.operations}
                </small>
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
      </div>

      <div className="row g-3 mt-1 overview-metrics">
        {metrics.map((metric) => (
          <div className="col-12 col-md-6 col-xl-3" key={metric.id}>
            <StatCard label={metric.label} value={number.format(metric.value)} hint={metric.hint} />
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
              activeIndex={currentDayIndex < 0 ? undefined : currentDayIndex}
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
                        {dateKey(session.startsAt) !== dateKey(session.endsAt) &&
                          ` · ${text.nextDay}`}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </AdminLayout>
  );
}
