import { useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { apiErrorText } from '../../i18n/apiErrors';
import { SessionContext } from '../../Session';
import { Avatar, Brand, Button } from '../../components';
import { authText } from '../../i18n/auth';
import { languageLabels } from '../../i18n/languages';
import { studentText, type StudentLanguage } from '../../i18n/student';
import type { StudentSection } from './studentTypes';
import ThemeSwitcher from '../../components/ThemeSwitcher';

type StudentLayoutProps = {
  activePage: StudentSection;
  language: StudentLanguage;
  onLanguageChange?: (language: StudentLanguage) => void;
  unreadNotifications?: number;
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
    unreadNotifications = 0,
    children,
  } = properties;
  const session = useContext(SessionContext);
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

  return (
    <div className="student-layout" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <a className="skip-link" href="#student-main" onClick={(event) => { event.preventDefault(); document.getElementById('student-main')?.focus(); }}>
        {language === 'fr' ? 'Aller au contenu' : language === 'ar' ? 'انتقل إلى المحتوى' : 'Skip to content'}
      </a>
      <header className="student-header">
        <div className="student-header-inner">
          <div className="student-brand-group">
            <Brand href="/home" />
            <span className="student-brand-caption">{text.campusSpaces}</span>
          </div>
          <nav className="student-desktop-nav" aria-label={text.menu}>
            {navigation.map((item) => (
              <Link
                key={item.id}
                to={`/${item.id}`}
                className={activePage === item.id ? 'active' : ''}
                aria-current={activePage === item.id ? 'page' : undefined}
              >
                {labels[item.id]}
              </Link>
            ))}
          </nav>
          <div className="student-header-actions">
            <ThemeSwitcher language={language} />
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
            <Link
              className="student-notification-link"
              to="/notifications"
              aria-label={`${text.notifications} (${unreadNotifications})`}
            >
              <i className="bi bi-bell" aria-hidden="true" />
              {unreadNotifications > 0 && (
                <span className="student-unread-count" aria-hidden="true">
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </span>
              )}
            </Link>
            {session?.user && (
              <div className="student-account">
                <Avatar name={session.user.name || session.user.email} size={32} />
                <span>{session.user.name || session.user.email}</span>
              </div>
            )}
            {session?.user && (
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
        <span>Africa/Casablanca</span>
        <Link to="/privacy">{accountText.privacy}</Link>
        <Link to="/terms">{accountText.terms}</Link>
      </footer>

      <nav className="student-mobile-nav" aria-label={text.menu}>
        {navigation.map((item) => (
          <Link
            key={item.id}
            to={`/${item.id}`}
            aria-current={activePage === item.id ? 'page' : undefined}
          >
            <i className={`bi bi-${item.icon}`} style={{ fontSize: 19 }} aria-hidden="true" />
            <span>
              {labels[item.id]}
              {item.id === 'notifications' && unreadNotifications > 0
                ? ` (${unreadNotifications})`
                : ''}
            </span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
