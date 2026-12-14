import { managementHome, roomAndBookingManagers } from '../../auth/permissions';
import { Link } from 'react-router';
import { useContext, useEffect, useState, type ReactNode } from 'react';
import { Alert, Button } from '../../components';
import { apiErrorText } from '../../language/translations/apiErrors';
import { authText } from '../../language/translations/auth';
import { publicText, type PublicLanguage } from '../../language/translations/public';
import { studentText } from '../../language/translations/student';
import { accountError, accountStatus, SessionContext } from '../../auth/Session';
import { LanguageSwitcher } from '../../language/LanguageSwitcher';
import { SiteFooter, SiteHeader } from './SiteChrome';
import ThemeSwitcher from '../../theme/ThemeSwitcher';

type PublicLayoutProps = {
  language: PublicLanguage;
  onLanguageChange?: (language: PublicLanguage) => void;
  activePage: 'home' | 'privacy' | 'terms' | 'apiDemo';
  homeSection?: 'home' | 'how-it-works' | 'spaces';
  children: ReactNode;
};

export default function PublicLayout(properties: PublicLayoutProps) {
  const { language, onLanguageChange, activePage, homeSection, children } = properties;
  const text = publicText[language];
  const auth = authText[language];
  const student = studentText[language];

  const session = useContext(SessionContext)!;
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState<unknown>();
  const [menuOpen, setMenuOpen] = useState(false);
  const user = session.user;
  const status = accountStatus(user) ?? accountError(session.error);

  useEffect(() => {
    if (!menuOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setMenuOpen(false);
      document.querySelector<HTMLButtonElement>('.site-menu-toggle')?.focus();
    }
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [menuOpen]);

  async function signOut() {
    setSigningOut(true);
    setLogoutError(undefined);
    try {
      await session.signOut();
    } catch (error) {
      setLogoutError(error);
    } finally {
      setSigningOut(false);
    }
  }

  const closeMenu = () => setMenuOpen(false);
  const currentSection = activePage === 'home' ? homeSection ?? 'home' : undefined;
  const sections = [
    { key: 'home', to: '/home', label: text.home },
    { key: 'how-it-works', to: '/home?section=how-it-works', label: text.stepsTitle },
    { key: 'spaces', to: '/home?section=spaces', label: text.spacesNav },
  ] as const;

  function sectionLinks(className: string) {
    return sections.map((section) => (
      <Link
        key={section.key}
        className={className}
        to={section.to}
        aria-current={currentSection === section.key ? 'location' : undefined}
        onClick={closeMenu}
      >
        {section.label}
      </Link>
    ));
  }

  function accountActions(size: '' | 'w-100') {
    const primary = `btn btn-primary text-nowrap ${size}`;
    const secondary = `btn btn-outline-secondary text-nowrap ${size}`;
    let actions: ReactNode;

    if (session.checking) {
      actions = <span className="site-status" role="status">{student.loadingSession}</span>;
    } else if (status) {
      actions = <Link className={secondary} to={'/account/' + status} onClick={closeMenu}>{auth.accountAccess}</Link>;
    } else if (session.error) {
      actions = (
        <Button variant="outline-secondary" className={`text-nowrap ${size}`} onClick={session.refresh}>
          {student.retrySession}
        </Button>
      );
    } else if (user && roomAndBookingManagers.includes(user.role)) {
      actions = <Link className={primary} to={managementHome(user.role)}>{user.role === 'ADMIN' ? text.adminDashboard : text.manageRooms}</Link>;
    } else if (user?.status === 'APPROVED') {
      actions = (
        <>
          <Link className={secondary} to="/rooms" onClick={closeMenu}>{text.myRooms}</Link>
          <Link className={primary} to="/bookings" onClick={closeMenu}>{student.bookings}</Link>
        </>
      );
    } else {
      actions = (
        <>
          <Link className={secondary} to="/auth/login" onClick={closeMenu}>{text.signIn}</Link>
          <Link className={primary} to="/auth/register" onClick={closeMenu}>{text.createAccount}</Link>
        </>
      );
    }

    return (
      <>
        {actions}
        {user && !session.checking && (
          <Button
            variant="outline-secondary"
            className={`text-nowrap ${size}`}
            loading={signingOut}
            onClick={() => void signOut()}
          >
            {auth.logout}
          </Button>
        )}
      </>
    );
  }

  return (
    <div className="site-layout public-layout" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <a className="skip-link" href="#public-main" onClick={(event) => { event.preventDefault(); document.getElementById('public-main')?.focus(); }}>
        {text.skipToContent}
      </a>
      <SiteHeader
        sticky
        brandHref="/home"
        nav={<nav className="site-nav" aria-label={text.homeNavigation}>{sectionLinks('site-nav-link')}</nav>}
        actions={
          <>
            <ThemeSwitcher language={language} />
            <LanguageSwitcher language={language} onChange={onLanguageChange} />
            <div className="site-header-account">{accountActions('')}</div>
          </>
        }
        menu={{
          open: menuOpen,
          onToggle: () => setMenuOpen((open) => !open),
          openLabel: text.openMenu,
          closeLabel: text.closeMenu,
          drawerId: 'public-menu',
          drawer: (
            <>
              <nav className="site-drawer-nav" aria-label={text.homeNavigation}>{sectionLinks('site-drawer-link')}</nav>
              <div className="site-drawer-actions">{accountActions('w-100')}</div>
            </>
          ),
        }}
      />
      <main id="public-main" className="site-main" tabIndex={-1}>
        {Boolean(logoutError) && (
          <div className="site-container site-main-alert">
            <Alert variant="danger" role="alert">{apiErrorText(logoutError, language)}</Alert>
          </div>
        )}
        {children}
      </main>
      <SiteFooter language={language} current={activePage === 'privacy' || activePage === 'terms' ? activePage : undefined} />
    </div>
  );
}
