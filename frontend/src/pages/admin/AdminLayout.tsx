import { Alert, Avatar, Brand, Button } from '../../components';
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import ThemeSwitcher from '../../components/ThemeSwitcher';
import { adminLayoutText } from '../../i18n/admin/adminLayout';
import type { Language } from '../../i18n/languages';
import { publicText } from '../../i18n/public';
import { managementHome } from '../../permissions';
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
};

export function getMenuLinks(language: Language, role: ApiUser['role'] = 'ADMIN'): AdminNavItem[] {
  const text = adminLayoutText[language];
  const dashboard: AdminNavItem = { id: 'dashboard', href: '/admin/dashboard', label: text.dashboard, icon: 'bar-chart' };
  const users: AdminNavItem = { id: 'users', href: '/admin/users', label: text.users, icon: 'people' };
  const rooms: AdminNavItem = { id: 'rooms', href: '/admin/rooms', label: text.navRooms, icon: 'door-closed' };
  const reservations: AdminNavItem = { id: 'reservations', href: '/admin/reservations', label: text.reservations, icon: 'calendar-event' };
  const importExport: AdminNavItem = { id: 'importExport', href: '/admin/importExport', label: text.imports, icon: 'upload' };
  const apiAccess: AdminNavItem = { id: 'apiAccess', href: '/admin/apiAccess', label: text.apiAccess, icon: 'key' };

  if (role === 'MODERATOR') {
    return [rooms, reservations];
  }

  return [dashboard, users, rooms, reservations, importExport, apiAccess];
}

export default function AdminLayout({ language, onLanguageChange, children }: AdminLayoutProps) {
  const text = adminLayoutText[language];
  const session = useContext(SessionContext)!;
  const user = session.user!;
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const menuRef = useRef<HTMLDialogElement>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const homePath = managementHome(user.role);
  const menuLinks = getMenuLinks(language, user.role);
  const currentPage = menuLinks.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
  const tabLinks = menuLinks.slice(0, 4);
  const moreLinks = menuLinks.slice(4);
  const userName = user.name || user.email || text.administrator;


  function scrollToTop() {
    window.scrollTo(0, 0);
  }

  function closeMobileMenu() {
    menuRef.current?.close();
  }

  useEffect(() => {
    scrollToTop();
    closeMobileMenu();
  }, [pathname, search]);

  async function logout() {
    setLoggingOut(true);
    setLogoutError('');
    try {
      await session.signOut();
      navigate('/auth/login', { replace: true });
    } catch {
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


  function renderDesktopSidebar() {
    return (
      <aside className="admin-sidebar sticky-top d-none d-md-flex flex-column overflow-y-auto px-2 px-xl-3 pb-3">
        <div className="admin-sidebar-brand d-flex align-items-center flex-shrink-0 px-0 px-xl-2">
          <Brand href={homePath} />
        </div>
        <nav className="admin-nav flex-grow-1" aria-label={text.workspace}>
          <ul className="d-grid gap-1 list-unstyled p-0 mt-3 mb-0" role="list">
            {menuLinks.map((item) => (
              <li key={item.id}>
                <NavLink to={item.href} className="admin-nav-link nav-link d-flex flex-column flex-xl-row align-items-center justify-content-center justify-content-xl-start gap-1 gap-xl-2 px-0 px-xl-3 py-0">
                  <i className={`bi bi-${item.icon}`} aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
    );
  }


  function renderHeader() {
    return (
      <header className="admin-topbar sticky-top">
        <div className="admin-topbar-inner d-flex align-items-center justify-content-between gap-2 gap-md-4">
          <div className="admin-topbar-brand d-md-none">
            <Brand href={homePath} />
          </div>
          <div className="d-none d-md-block">{account}</div>
          <div className="admin-topbar-actions d-flex align-items-center gap-1 gap-md-2">
            <Notifications language={language} />
            <ThemeSwitcher language={language} />
            <LanguageSwitcher language={language} onChange={onLanguageChange} />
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

  function renderFooter() {
    return (
      <footer className="admin-footer border-top py-3 text-body-secondary small">
        <div className="admin-container d-flex flex-wrap align-items-center justify-content-between gap-2">
          <span>{text.footer}</span>
          <nav className="d-flex gap-3" aria-label={publicText[language].legalNavigation}>
            <Link to="/privacy">{publicText[language].privacy}</Link>
            <Link to="/terms">{publicText[language].terms}</Link>
          </nav>
        </div>
      </footer>
    );
  }


  function renderMobileTabbar() {
    return (
      <nav className="admin-tabbar d-grid d-md-none fixed-bottom" aria-label={text.workspace}>
        {tabLinks.map((item) => (
          <NavLink key={item.id} to={item.href} className="admin-tab d-flex flex-column align-items-center justify-content-center gap-1 border-0 bg-transparent text-center text-decoration-none">
            <span className="admin-tab-icon"><i className={`bi bi-${item.icon}`} aria-hidden="true" /></span>
            <span>{item.label}</span>
          </NavLink>
        ))}
        {moreLinks.length > 0 && (
          <button
            type="button"
            className={`admin-tab d-flex flex-column align-items-center justify-content-center gap-1 border-0 bg-transparent text-center text-decoration-none ${currentPage && !tabLinks.includes(currentPage) ? 'active' : ''}`}
            aria-haspopup="dialog"
            onClick={() => menuRef.current?.showModal()}
          >
            <span className="admin-tab-icon">
              <i className="bi bi-three-dots" aria-hidden="true" />
            </span>
            <span>{text.more}</span>
          </button>
        )}
      </nav>
    );
  }

  function renderMobileMenu() {
    return (
      <dialog
        ref={menuRef}
        className="bookit-modal admin-menu"
        aria-label={text.menu}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeMobileMenu();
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
              onClick={closeMobileMenu}
            >
              <i className="bi bi-x-lg" aria-hidden="true" />
            </button>
          </div>
          <nav aria-label={text.menu}>
            <ul className="admin-menu-list d-grid gap-2 list-unstyled p-0 m-0" role="list">
              {moreLinks.map((item) => (
                <li key={item.id}>
                  <NavLink to={item.href} className="admin-menu-link d-flex flex-column align-items-center justify-content-center gap-2 px-1 py-2 border rounded-4 fw-bold text-center text-decoration-none" onClick={closeMobileMenu}>
                    <span className="admin-tab-icon"><i className={`bi bi-${item.icon}`} aria-hidden="true" /></span>
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </dialog>
    );
  }

  return (
    <div className="admin-app" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      {renderDesktopSidebar()}

      <div className="admin-column d-flex flex-column">
        {renderHeader()}
        <main className="admin-main flex-grow-1 pb-4 pb-md-5">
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

        {renderFooter()}
      </div>

      {renderMobileTabbar()}
      {moreLinks.length > 0 && renderMobileMenu()}
    </div>
  );
}
