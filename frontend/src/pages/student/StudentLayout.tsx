import { useContext, useState } from 'react';
import { apiErrorText } from '../../i18n/apiErrors';
import { StudentSession } from './StudentSession';
import type { MouseEvent, ReactNode } from 'react';
import { Avatar, Brand, Button, ThemeToggle } from '../../components';
import { authText } from '../../i18n/auth';
import { languageLabels } from '../../i18n/languages';
import { studentText, type StudentLanguage } from '../../i18n/student';
import type { StudentSection } from './studentTypes';

type StudentLayoutProps = {
  activePage: StudentSection;
  language: StudentLanguage;
  onLanguageChange?: (language: StudentLanguage) => void;
  onNavigate?: (page: StudentSection | 'admin') => void;
  unreadNotifications?: number;
  preview?: boolean;
  children: ReactNode;
};

const navigation: { id: StudentSection; icon: string }[] = [
  { id: 'rooms', icon: 'door-closed' },
  { id: 'bookings', icon: 'calendar-event' },
  { id: 'notifications', icon: 'bell' },
  { id: 'activity', icon: 'bar-chart' },
];

export default function StudentLayout(properties: StudentLayoutProps) {
  const {
    activePage,
    language,
    onLanguageChange,
    onNavigate,
    unreadNotifications = 0,
    preview = false,
    children,
  } = properties;
  const session = useContext(StudentSession);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  async function signOut() {
    if (!session || loggingOut) return;
    setLoggingOut(true);
    setLogoutError(false);
    try {
      await session.signOut();
    } catch {
      setLogoutError(true);
    } finally {
      setLoggingOut(false);
    }
  }

  const text = studentText[language];
  const accountText = authText[language];

  const labels: Record<StudentSection, string> = {
    rooms: text.rooms,
    bookings: text.bookings,
    notifications: text.notifications,
    activity: text.activity,
  };

  function select(event: MouseEvent<HTMLAnchorElement>, page: StudentSection | 'admin') {
    if (
      event.button === 0 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey &&
      !event.altKey &&
      onNavigate
    ) {
      event.preventDefault();
      onNavigate(page);
      document.getElementById('student-main')?.focus();
    }
  }

  return (
    <div className="student-layout" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <a className="skip-link" href="#student-main" onClick={(event) => { event.preventDefault(); document.getElementById('student-main')?.focus(); }}>
        {language === 'fr' ? 'Aller au contenu' : language === 'ar' ? 'انتقل إلى المحتوى' : 'Skip to content'}
      </a>
      <header className="student-header">
        <div className="student-header-inner">
          <div className="student-brand-group">
            <Brand href="#home" />
            <span className="student-brand-caption">{text.campusSpaces}</span>
          </div>
          <nav className="student-desktop-nav" aria-label={text.menu}>
            {navigation.map((item) => (
              <a
                key={item.id}
                href={`#${preview ? 'preview/' : ''}${item.id}`}
                className={activePage === item.id ? 'active' : ''}
                aria-current={activePage === item.id ? 'page' : undefined}
                onClick={(event) => select(event, item.id)}
              >
                {labels[item.id]}
              </a>
            ))}
          </nav>
          <div className="student-header-actions">
            <ThemeToggle language={language} />
            <div className="language-switch" role="group" aria-label={languageLabels[language]}>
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
            <a
              className="student-notification-link"
              href={preview ? "#preview/notifications" : "#notifications"}
              aria-label={`${text.notifications} (${unreadNotifications})`}
              onClick={(event) => select(event, 'notifications')}
            >
              <i className="bi bi-bell" aria-hidden="true" />
              {unreadNotifications > 0 && (
                <span className="student-unread-count" aria-hidden="true">
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </span>
              )}
            </a>
            {preview ? (
              <div className="student-auth-links">
                <a href="#auth/login">{accountText.goToLogin}</a>
                <a className="student-auth-primary" href="#auth/register">
                  {accountText.goToRegister}
                </a>
              </div>
            ) : (
              <div className="student-account">
                <Avatar name={session?.user.name || session?.user.email || text.accountName} size={32} />
                <span>{session?.user.name || session?.user.email || text.accountName}</span>
              </div>
            )}
            {!preview && session && (
              <Button variant="link" loading={loggingOut} onClick={() => void signOut()}
                title={accountText.logout} aria-label={accountText.logout}>
                <i className="bi bi-box-arrow-right" aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>
      </header>

      <main id="student-main" className="student-main" tabIndex={-1}>
        {logoutError && <p role="alert">{apiErrorText(undefined, language)}</p>}
        {children}
      </main>

      <footer className="student-footer">
        <span>BookIt · {text.studentWorkspace}</span>
        <span>{preview ? text.preview : 'Africa/Casablanca'}</span>
        {preview && <a href="#admin" onClick={(event) => select(event, 'admin')}>
          {text.adminPreview}
        </a>}
        {preview && <a href="#auth/login">{accountText.goToLogin}</a>}
        {preview && <a href="#auth/register">{accountText.goToRegister}</a>}
        <a href="#privacy">{accountText.privacy}</a>
        <a href="#terms">{accountText.terms}</a>
      </footer>

      <nav className="student-mobile-nav" aria-label={text.menu}>
        {navigation.map((item) => (
          <a
            key={item.id}
            href={`#${preview ? 'preview/' : ''}${item.id}`}
            aria-current={activePage === item.id ? 'page' : undefined}
            onClick={(event) => select(event, item.id)}
          >
            <i className={`bi bi-${item.icon}`} style={{ fontSize: 19 }} aria-hidden="true" />
            <span>
              {labels[item.id]}
              {item.id === 'notifications' && unreadNotifications > 0
                ? ` (${unreadNotifications})`
                : ''}
            </span>
          </a>
        ))}
      </nav>
    </div>
  );
}
