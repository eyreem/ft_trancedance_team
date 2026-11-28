import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { apiErrorMessage } from '../../i18n/apiErrors';
import { Alert, AppLayout, Avatar, Button, Card, Spinner } from '../../components';
import type { NavigationItem } from '../../components/AppLayout';
import { adminLayoutText } from '../../i18n/admin/adminLayout';
import type { Language } from '../../i18n/languages';
import { apiRequest } from './adminApi';

export type AdminSection =
  | 'overview'
  | 'applications'
  | 'users'
  | 'rooms'
  | 'reservations'
  | 'analytics'
  | 'importExport'
  | 'apiAccess'
  | 'notifications';

export type PageProps = {
  language?: Language;
  onLanguageChange?: (language: Language) => void;
  pendingApplications?: number;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
};

type AdminLayoutProps = PageProps & {
  activePage: AdminSection;
  title: string;
  description?: string;
  actions?: ReactNode;
  actionError?: string;
  loadingLabel?: string;
  errorTitle?: string;
  note?: ReactNode;
  children: ReactNode;
};

export default function AdminLayout(properties: AdminLayoutProps) {
  const {
    activePage,
    language = 'en',
    onLanguageChange,
    pendingApplications,
    title,
    description,
    actions,
    children,
    loading = false,
    error,
    actionError,
    loadingLabel,
    errorTitle,
    note,
    onRetry,
  } = properties;

  const text = adminLayoutText[language];
  const navigate = useNavigate();
  useEffect(() => {
    document.title = `${title} | BookIt`;
    return () => { document.title = 'BookIt'; };
  }, [title]);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  async function logout() {
    setLoggingOut(true);
    setLogoutError('');
    try {
      await apiRequest('auth/logout', { method: 'POST' });
      navigate('/#auth/login', { replace: true });
    } catch {
      setLogoutError(text.loadError);
    } finally {
      setLoggingOut(false);
    }
  }
  function errorMessage(value: string) {
    const translated = apiErrorMessage(value, language);
    if (translated) return translated;
    if (value === '401') return text.loginRequired;
    if (value === '403') return text.accessDenied;
    if (value === '404') return text.notFound;
    if (value === 'UNAUTHENTICATED') return text.loginRequired;
    if (value === 'FORBIDDEN') return text.accessDenied;
    if (value === 'NOT_FOUND') return text.notFound;
    if (value === 'ACTIVE_BOOKING_EXISTS') return text.activeBooking;
    if (value === 'STUDENT_IDENTITY_REQUIRED') return text.studentIdentity;
    if (value === 'ACCOUNT_STATUS_CONFLICT' || value === 'CONFLICT' || value === '409')
      return text.conflict;
    if (value === 'EMAIL_ALREADY_EXISTS') return text.duplicateEmail;
    if (value === 'RATE_LIMIT_EXCEEDED') return text.rateLimit;
    if (value === 'API_KEY_INVALID') return text.invalidKey;
    if (value === 'INTERNAL_SERVER_ERROR' || value === 'Failed to fetch' || value === 'network')
      return text.loadError;
    if (/^5\d\d$/.test(value)) return text.loadError;
    return value;
  }

  let direction: 'ltr' | 'rtl' = 'ltr';
  if (language === 'ar') direction = 'rtl';

  let currentLoadingLabel = loadingLabel;
  if (currentLoadingLabel === undefined) currentLoadingLabel = text.loading;

  let currentErrorTitle = errorTitle;
  if (currentErrorTitle === undefined) currentErrorTitle = text.loadError;

  const navigation: (NavigationItem & { id: AdminSection })[] = [
    {
      id: 'overview',
      href: '/admin/overview',
      label: text.overview,
      icon: <i className="bi bi-grid-1x2" aria-hidden="true" />,
    },
    {
      id: 'applications',
      href: '/admin/applications',
      label: text.navApplications,
      icon: <i className="bi bi-person-check" aria-hidden="true" />,
      badge: pendingApplications,
    },
    {
      id: 'users',
      href: '/admin/users',
      label: text.people,
      icon: <i className="bi bi-people" aria-hidden="true" />,
    },
    {
      id: 'rooms',
      href: '/admin/rooms',
      label: text.navRooms,
      icon: <i className="bi bi-door-closed" aria-hidden="true" />,
    },
    {
      id: 'reservations',
      href: '/admin/reservations',
      label: text.reservations,
      icon: <i className="bi bi-calendar-event" aria-hidden="true" />,
    },
    {
      id: 'analytics',
      href: '/admin/analytics',
      label: text.reports,
      icon: <i className="bi bi-bar-chart" aria-hidden="true" />,
    },
    {
      id: 'importExport',
      href: '/admin/importExport',
      label: text.imports,
      icon: <i className="bi bi-upload" aria-hidden="true" />,
      group: 'tools',
    },
    {
      id: 'apiAccess',
      href: '/admin/apiAccess',
      label: text.apiAccess,
      icon: <i className="bi bi-key" aria-hidden="true" />,
      group: 'tools',
    },
    {
      id: 'notifications',
      href: '/admin/notifications',
      label: text.navNotifications,
      icon: <i className="bi bi-bell" aria-hidden="true" />,
      group: 'tools',
    },
  ];
  const currentPage = navigation.find((item) => item.id === activePage);

  let pageContent: ReactNode;
  if (loading) {
    pageContent = (
      <Card>
        <Spinner label={currentLoadingLabel} />
      </Card>
    );
  } else if (error) {
    pageContent = (
      <Alert variant="danger" role="alert">
        <h2 className="h6">{currentErrorTitle}</h2>
        <p>{errorMessage(error)}</p>
        {onRetry && <Button onClick={onRetry}>{text.retry}</Button>}
      </Alert>
    );
  } else {
    pageContent = (
      <>
        {actionError && (
          <Alert variant="danger" role="alert">
            {errorMessage(actionError)}
          </Alert>
        )}
        {children}
        {note}
      </>
    );
  }

  return (
    <AppLayout
      navigation={navigation}
      direction={direction}
      breadcrumb={`${text.campusWorkspace} / ${currentPage?.label}`}
      labels={{
        menu: text.menu,
        closeMenu: text.closeMenu,
        workspace: text.workspace,
        footer: text.footer,
        tools: text.tools,
        connection: text.timezone,
      }}
      headerActions={
        <>
          <div className="language-switch">
            {(['en', 'fr', 'ar'] as const).map((value) => (
              <Button
                key={value}
                variant={language === value ? 'primary' : 'outline-secondary'}
                title={value.toUpperCase()}
                lang={value}
                aria-pressed={language === value}
                disabled={!onLanguageChange}
                onClick={() => onLanguageChange?.(value)}
              >
                {value.toUpperCase()}
              </Button>
            ))}
          </div>
          <div className="header-account">
            <Avatar name="Admin" size={32} />
            <span>{text.administrator}</span>
          </div>
          <Button
            variant="outline-secondary"
            loading={loggingOut}
            onClick={logout}
            title={text.logout}
            aria-label={text.logout}
          >
            <i className="bi bi-box-arrow-right" aria-hidden="true" />
            <span className="d-none d-sm-inline">{text.logout}</span>
          </Button>
        </>
      }
    >
      <section id={`admin-${activePage}`} lang={language} dir={direction}>
        <header className="mb-4">
          <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
            <div>
              <h1>{title}</h1>
              {description && <p className="text-secondary mb-0">{description}</p>}
            </div>
            {actions && (
              <div className="d-flex flex-wrap gap-2">
                <fieldset disabled={loading || Boolean(error)}>{actions}</fieldset>
              </div>
            )}
          </div>
        </header>
        {logoutError && (
          <Alert variant="danger" role="alert">
            {logoutError}
          </Alert>
        )}
        {pageContent}
      </section>
    </AppLayout>
  );
}
