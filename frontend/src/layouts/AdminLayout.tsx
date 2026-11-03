import type { ReactNode } from 'react';
import { Alert, AppLayout, Avatar, Button, Card, Icon, PageHeader, Spinner } from '../components';
import type { NavigationItem } from '../components/AppLayout';
import { adminText } from '../i18n/admin';
import { overviewText } from '../i18n/overview';
import type { AdminSection, PageProps } from '../types/admin';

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

export default function AdminLayout({
  activePage,
  language = 'en',
  onNavigate,
  onLanguageChange,
  pendingApplications,
  title,
  description,
  actions,
  children,
  loading = false,
  error,
  actionError,
  preview = false,
  loadingLabel,
  errorTitle,
  note,
  onRetry,
}: AdminLayoutProps) {
  const text = adminText[language];

  const navigation: (NavigationItem & { id: AdminSection })[] = [
    {
      id: 'overview',
      href: '#overview',
      label: text.overview,
      icon: <Icon name="overview" />,
      mobile: true,
    },
    {
      id: 'applications',
      href: '#applications',
      label: text.navApplications,
      icon: <Icon name="applications" />,
      badge: pendingApplications,
      mobile: true,
    },
    { id: 'users', href: '#users', label: text.people, icon: <Icon name="people" />, mobile: true },
    {
      id: 'rooms',
      href: '#rooms',
      label: text.navRooms,
      icon: <Icon name="rooms" />,
      mobile: true,
    },
  ];
  const currentPage = navigation.find((item) => item.id === activePage);

  function selectPage(href: string) {
    const item = navigation.find((item) => item.href === href);
    if (item) onNavigate?.(item.id);
  }

  return (
    <AppLayout
      navigation={navigation}
      activeHref={`#${activePage}`}
      direction={language === 'ar' ? 'rtl' : 'ltr'}
      breadcrumb={`${text.campusWorkspace} / ${currentPage?.label}`}
      onSelect={onNavigate ? selectPage : undefined}
      labels={{
        skip: text.skip,
        menu: text.menu,
        workspace: text.workspace,
        timezone: text.timezone,
        footer: text.footer,
        tools: text.tools,
        connection: preview ? text.previewStatus : text.timezone,
        more: text.more,
      }}
      headerActions={
        <>
          <div
            className="language-switch"
            role="group"
            aria-label={overviewText[language].language}
          >
            {(['en', 'fr', 'ar'] as const).map((value) => (
              <Button
                key={value}
                variant={language === value ? 'primary' : 'secondary'}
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
        </>
      }
    >
      <section id={activePage} lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
        <PageHeader
          title={title}
          description={description}
          actions={actions && <fieldset disabled={loading || Boolean(error)}>{actions}</fieldset>}
        />
        {loading ? (
          <Card>
            <Spinner label={loadingLabel ?? text.loading} />
          </Card>
        ) : error ? (
          <Alert variant="danger">
            <h2 className="h6">{errorTitle ?? text.loadError}</h2>
            <p>{error}</p>
            {onRetry && <Button onClick={onRetry}>{text.retry}</Button>}
          </Alert>
        ) : (
          <>
            {actionError && <Alert variant="danger">{actionError}</Alert>}
            {children}
            {note ??
              (preview && (
                <p className="preview-note" role="status">
                  <strong>{text.preview}</strong>
                  {text.previewHint}
                </p>
              ))}
          </>
        )}
      </section>
    </AppLayout>
  );
}
