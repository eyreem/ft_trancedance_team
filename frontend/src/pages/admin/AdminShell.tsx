import { managementHome } from '../../permissions';
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { Alert, Avatar, Brand, Button } from '../../components';
import { adminLayoutText } from '../../i18n/admin/adminLayout';
import type { Language } from '../../i18n/languages';
import { SessionContext } from '../../Session';
import { LanguageSwitcher } from '../public/SiteChrome';
import { apiRequest } from './adminApi';
import Notifications from './Notifications';
import { adminNavigation, type AdminNavItem, type AdminSection } from './adminNavigation';
import ThemeSwitcher from '../../components/ThemeSwitcher';

const tabSections: AdminSection[] = ['dashboard', 'users', 'rooms', 'reservations'];

type AdminShellProps = {
  language: Language;
  onLanguageChange?: (language: Language) => void;
  children: ReactNode;
};

export default function AdminShell({ language, onLanguageChange, children }: AdminShellProps) {
  const text = adminLayoutText[language];
  const session = useContext(SessionContext);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const main = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  const role = session!.user!.role;
  const home = managementHome(role);
  const items = adminNavigation(language, role);
  const current = items.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
  const name = session?.user?.name || session?.user?.email || text.administrator;

  useEffect(() => {
    window.scrollTo(0, 0);
    menu.current?.close();

    if (document.activeElement === document.body) main.current?.focus({ preventScroll: true });
  }, [pathname, search]);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  async function logout() {
    setLoggingOut(true);
    setLogoutError('');
    try {
      await apiRequest('auth/logout', { method: 'POST' });
      navigate('/#auth/login', { replace: true });
    } catch {
      menu.current?.close();
      setLogoutError(text.loadError);
    } finally {
      setLoggingOut(false);
    }
  }

  const account = (
    <div className="admin-account">
      <Avatar name={name} size={40} />
      <span className="admin-account-text">
        <strong><bdi>{name}</bdi></strong>
        <small>{role === 'MODERATOR' ? text.moderator : text.administrator}</small>
      </span>
    </div>
  );

  return (
    <div className="admin-app" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <a
        className="skip-link"
        href="#admin-main"
        onClick={(event) => {
          event.preventDefault();
          main.current?.focus();
        }}
      >
        {text.skipToContent}
      </a>

      <aside className="admin-sidebar">
        <div className="admin-sidebar-brand">
          <Brand href={home} />
        </div>
        <AdminNav items={items} labels={text} />
      </aside>

      <div className="admin-column">
        <header className={scrolled ? 'admin-topbar is-scrolled' : 'admin-topbar'}>
          <div className="admin-topbar-inner">
            <div className="admin-topbar-brand">
              <Brand href={home} />
            </div>
            <p className="admin-crumbs">
              <Link to={home}>{text.campusWorkspace}</Link>
              {current && (
                <>
                  <i className="bi bi-chevron-right" aria-hidden="true" />
                  <span>{current.label}</span>
                </>
              )}
            </p>
            <div className="admin-topbar-actions">
              <Notifications language={language} />
              <ThemeSwitcher language={language} />
              <LanguageSwitcher language={language} onChange={onLanguageChange} />
              {account}
              <Button
                variant="outline-secondary"
                className="admin-logout"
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

        <main id="admin-main" ref={main} className="admin-main" tabIndex={-1}>
          {logoutError && (
            <div className="admin-container admin-logout-error">
              <Alert variant="danger" role="alert">{logoutError}</Alert>
            </div>
          )}
          <div key={pathname} className="admin-outlet">
            {children}
          </div>
        </main>

        <footer className="admin-footer">
          <div className="admin-container">{text.footer}</div>
        </footer>
      </div>

      <nav className="admin-tabbar" aria-label={text.workspace}>
        {items.filter((item) => tabSections.includes(item.id)).map((item) => (
          <NavLink key={item.id} to={item.href} className="admin-tab">
            <NavIcon item={item} />
            <span>{item.label}</span>
          </NavLink>
        ))}
        <button
          type="button"
          className={current && !tabSections.includes(current.id) ? 'admin-tab active' : 'admin-tab'}
          aria-haspopup="dialog"
          onClick={() => menu.current?.showModal()}
        >
          <span className="admin-tab-icon"><i className="bi bi-three-dots" aria-hidden="true" /></span>
          <span>{text.more}</span>
        </button>
      </nav>

      <dialog
        ref={menu}
        className="bookit-modal admin-menu"
        aria-label={text.menu}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="admin-menu-body">
          <div className="admin-menu-head">
            {account}
            <button
              type="button"
              className="bookit-icon-button"
              title={text.closeMenu}
              aria-label={text.closeMenu}
              onClick={() => menu.current?.close()}
            >
              <i className="bi bi-x-lg" aria-hidden="true" />
            </button>
          </div>
          <nav aria-label={text.menu}>
            <ul className="admin-menu-list" role="list">
              {items.map((item) => (
                <li key={item.id}>
                  <NavLink to={item.href} className="admin-menu-link" onClick={() => menu.current?.close()}>
                    <NavIcon item={item} />
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="admin-menu-foot">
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

function NavIcon({ item }: { item: AdminNavItem }) {
  return (
    <span className="admin-tab-icon">
      <i className={`bi bi-${item.icon}`} aria-hidden="true" />
    </span>
  );
}

type AdminNavProps = {
  items: AdminNavItem[];
  labels: { workspace: string; tools: string };
};

function AdminNav({ items, labels }: AdminNavProps) {
  return (
    <nav className="admin-nav" aria-label={labels.workspace}>
      {(['workspace', 'tools'] as const).filter((group) => items.some((item) => item.group === group)).map((group) => (
        <div key={group} className="admin-nav-group">
          <p className="admin-nav-caption">{labels[group]}</p>
          <ul role="list">
            {items.filter((item) => item.group === group).map((item) => (
              <li key={item.id}>
                <NavLink to={item.href} className="admin-nav-link">
                  <i className={`bi bi-${item.icon}`} aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
