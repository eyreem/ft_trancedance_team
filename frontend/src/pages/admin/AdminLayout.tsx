import { Alert, Avatar, Brand, Button } from '../../components';
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import ThemeSwitcher from '../../components/ThemeSwitcher';
import { adminLayoutText } from '../../i18n/admin/adminLayout';
import type { Language } from '../../i18n/languages';
import { publicText } from '../../i18n/public';
import { canOpenManagementPage, managementHome } from '../../permissions';
import type { ApiUser } from '../../api/auth';
import { SessionContext } from '../../Session';
import { LanguageSwitcher } from '../public/SiteChrome';
import Notifications from './notifications/Notifications';

type AdminLayoutProps = {
  language: Language;
  onLanguageChange?: (language: Language) => void;
  children: ReactNode;
};

export type AdminSection =
  | 'dashboard'
  | 'users'
  | 'rooms'
  | 'reservations'
  | 'importExport'
  | 'apiAccess';

type AdminNavItem = {
  id: AdminSection;
  href: string;
  label: string;
  icon: string;
  group: 'workspace' | 'tools';
};

export function adminNavigation(language: Language, role: ApiUser['role'] = 'ADMIN'): AdminNavItem[] {
  const text = adminLayoutText[language];
  const links: AdminNavItem[] = [
    { id: 'dashboard', href: '/admin/dashboard', label: text.dashboard, icon: 'bar-chart', group: 'workspace' },
    { id: 'users', href: '/admin/users', label: text.users, icon: 'people', group: 'workspace' },
    { id: 'rooms', href: '/admin/rooms', label: text.navRooms, icon: 'door-closed', group: 'workspace' },
    { id: 'reservations', href: '/admin/reservations', label: text.reservations, icon: 'calendar-event', group: 'workspace' },
    { id: 'importExport', href: '/admin/importExport', label: text.imports, icon: 'upload', group: 'tools' },
    { id: 'apiAccess', href: '/admin/apiAccess', label: text.apiAccess, icon: 'key', group: 'tools' },
  ];
  return links.filter((item) => canOpenManagementPage(role, item.href));
}

export default function AdminLayout({ language, onLanguageChange, children }: AdminLayoutProps) {
  const text = adminLayoutText[language];
  const session = useContext(SessionContext)!;
  const user = session.user!;
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const contentRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDialogElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const homePath = managementHome(user.role);
  const navigation = adminNavigation(language, user.role);
  const currentPage = navigation.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
  const userName = user.name || user.email || text.administrator;

  useEffect(() => {
    window.scrollTo(0, 0);
    menuRef.current?.close();
    if (document.activeElement === document.body) contentRef.current?.focus({ preventScroll: true });
  }, [pathname, search]);

  useEffect(() => {
    function updateScroll() {
      setScrolled(window.scrollY > 8);
    }
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    return () => window.removeEventListener('scroll', updateScroll);
  }, []);

  async function logout() {
    setLoggingOut(true);
    setLogoutError('');
    try {
      await session.signOut();
      navigate('/auth/login', { replace: true });
    } catch {
      menuRef.current?.close();
      setLogoutError(text.loadError);
    } finally {
      setLoggingOut(false);
    }
  }

  const account = (
    <div className="admin-account d-flex align-items-center gap-2">
      <Avatar name={userName} size={40} />
      <span className="admin-account-text">
        <strong className="text-truncate">
          <bdi>{userName}</bdi>
        </strong>
        <small className="text-truncate text-body-secondary">{user.role === 'MODERATOR' ? text.moderator : text.administrator}</small>
      </span>
    </div>
  );

  function renderSidebar() {
    return (
      <aside className="admin-sidebar sticky-top d-none d-md-flex flex-column overflow-y-auto px-2 px-xl-3 pb-3">
        <div className="admin-sidebar-brand d-flex align-items-center flex-shrink-0 px-0 px-xl-2">
          <Brand href={homePath} />
        </div>
        <nav className="admin-nav flex-grow-1" aria-label={text.workspace}>
          {(['workspace', 'tools'] as const)
            .filter((group) => navigation.some((item) => item.group === group))
            .map((group) => (
              <div key={group} className="admin-nav-group">
                <p className="small d-none d-xl-block mt-3 mx-3 mb-2 text-body-secondary">{text[group]}</p>
                <ul className="d-grid gap-1 list-unstyled p-0 m-0" role="list">
                  {navigation.filter((item) => item.group === group).map((item) => (
                    <li key={item.id}>
                      <NavLink to={item.href} className="admin-nav-link nav-link d-flex flex-column flex-xl-row align-items-center justify-content-center justify-content-xl-start gap-1 gap-xl-2 px-0 px-xl-3 py-0">
                        <i className={`bi bi-${item.icon}`} aria-hidden="true" />
                        <span>{item.label}</span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
        </nav>
      </aside>
    );
  }

  function renderHeader() {
    return (
      <header className={scrolled ? 'admin-topbar sticky-top is-scrolled' : 'admin-topbar sticky-top'}>
        <div className="admin-topbar-inner d-flex align-items-center justify-content-between gap-2 gap-md-4">
          <div className="admin-topbar-brand d-md-none">
            <Brand href={homePath} />
          </div>
          <p className="admin-crumbs d-none d-md-flex align-items-center gap-2 m-0 fw-bold text-nowrap">
            <Link className="d-inline-flex align-items-center fw-medium text-decoration-none" to={homePath}>{text.campusWorkspace}</Link>
            {currentPage && (
              <>
                <i className="bi bi-chevron-right" aria-hidden="true" />
                <span>{currentPage.label}</span>
              </>
            )}
          </p>
          <div className="admin-topbar-actions d-flex align-items-center gap-1 gap-md-2">
            <Notifications language={language} />
            <ThemeSwitcher language={language} />
            <LanguageSwitcher language={language} onChange={onLanguageChange} />
            <div className="d-none d-md-block">{account}</div>
            <Button
              variant="outline-secondary"
              className="admin-logout flex-shrink-0 p-0"
              loading={loggingOut}
              onClick={logout}
              title={text.logout}
              aria-label={text.logout}
            >
              {!loggingOut && <i className="bi bi-box-arrow-right" aria-hidden="true" />}
            </Button>
          </div>
        </div>
      </header>
    );
  }

  return (
    <div className="admin-app" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <a
        className="skip-link"
        href="#admin-main"
        onClick={(event) => {
          event.preventDefault();
          contentRef.current?.focus();
        }}
      >
        {text.skipToContent}
      </a>
      {renderSidebar()}
      <div className="admin-column d-flex flex-column">
        {renderHeader()}
        <main id="admin-main" ref={contentRef} className="admin-main flex-grow-1 pb-4 pb-md-5" tabIndex={-1}>
          {logoutError && (
            <div className="admin-container pt-3">
              <Alert variant="danger" role="alert">
                {logoutError}
              </Alert>
            </div>
          )}
          <div key={pathname} className="admin-outlet">
            {children}
          </div>
        </main>

        <footer className="admin-footer border-top py-3 text-body-secondary small">
          <div className="admin-container d-flex flex-wrap align-items-center justify-content-between gap-2">
            <span>{text.footer}</span>
            <nav className="d-flex gap-3" aria-label={publicText[language].legalNavigation}>
              <Link to="/privacy">{publicText[language].privacy}</Link>
              <Link to="/terms">{publicText[language].terms}</Link>
            </nav>
          </div>
        </footer>
      </div>

      <nav className="admin-tabbar d-grid d-md-none fixed-bottom" aria-label={text.workspace}>
        {navigation
          .filter((item) => item.group === 'workspace')
          .map((item) => (
            <NavLink key={item.id} to={item.href} className="admin-tab d-flex flex-column align-items-center justify-content-center gap-1 border-0 bg-transparent text-center text-decoration-none">
              <span className="admin-tab-icon"><i className={`bi bi-${item.icon}`} aria-hidden="true" /></span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        <button
          type="button"
          className={`admin-tab d-flex flex-column align-items-center justify-content-center gap-1 border-0 bg-transparent text-center text-decoration-none ${currentPage?.group === 'tools' ? 'active' : ''}`}
          aria-haspopup="dialog"
          onClick={() => menuRef.current?.showModal()}
        >
          <span className="admin-tab-icon">
            <i className="bi bi-three-dots" aria-hidden="true" />
          </span>
          <span>{text.more}</span>
        </button>
      </nav>

      <dialog
        ref={menuRef}
        className="bookit-modal admin-menu"
        aria-label={text.menu}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="d-grid gap-3 p-3">
          <div className="admin-menu-head d-flex align-items-center justify-content-between gap-3">
            {account}
            <button
              type="button"
              className="bookit-icon-button"
              title={text.closeMenu}
              aria-label={text.closeMenu}
              onClick={() => menuRef.current?.close()}
            >
              <i className="bi bi-x-lg" aria-hidden="true" />
            </button>
          </div>
          <nav aria-label={text.menu}>
            <ul className="admin-menu-list d-grid gap-2 list-unstyled p-0 m-0" role="list">
              {navigation.map((item) => (
                <li key={item.id}>
                  <NavLink to={item.href} className="admin-menu-link d-flex flex-column align-items-center justify-content-center gap-2 px-1 py-2 border rounded-4 fw-bold text-center text-decoration-none" onClick={() => menuRef.current?.close()}>
                    <span className="admin-tab-icon"><i className={`bi bi-${item.icon}`} aria-hidden="true" /></span>
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="admin-menu-foot d-flex flex-wrap align-items-center justify-content-between gap-3 pt-3 border-top text-body-secondary small">
            <Button variant="outline-secondary" loading={loggingOut} onClick={logout}>
              {!loggingOut && <i className="bi bi-box-arrow-right" aria-hidden="true" />}
              {text.logout}
            </Button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
