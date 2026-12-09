import { Alert, Avatar, Brand, Button } from '../../components';
import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router';
import ThemeSwitcher from '../../components/ThemeSwitcher';
import type { Language } from '../../i18n/languages';
import { LanguageSwitcher } from '../public/SiteChrome';
import { type AdminNavItem, type AdminSection } from './adminNavigation';
import Notifications from './notifications/Notifications';
import { useAdminShell } from './useAdminShell';

const tabSections: AdminSection[] = ['dashboard', 'users', 'rooms', 'reservations'];

type AdminShellProps = {
  language: Language;
  onLanguageChange?: (language: Language) => void;
  children: ReactNode;
};

export default function AdminShell({ language, onLanguageChange, children }: AdminShellProps) {
  const layout = useAdminShell(language);
  const { text } = layout;

  const account = (
    <div className="admin-account">
      <Avatar name={layout.name} size={40} />
      <span className="admin-account-text">
        <strong>
          <bdi>{layout.name}</bdi>
        </strong>
        <small>{layout.role === 'MODERATOR' ? text.moderator : text.administrator}</small>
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
          layout.main.current?.focus();
        }}
      >
        {text.skipToContent}
      </a>

      <aside className="admin-sidebar">
        <div className="admin-sidebar-brand">
          <Brand href={layout.home} />
        </div>
        <AdminNav items={layout.items} labels={text} />
      </aside>

      <div className="admin-column">
        <header className={layout.scrolled ? 'admin-topbar is-scrolled' : 'admin-topbar'}>
          <div className="admin-topbar-inner">
            <div className="admin-topbar-brand">
              <Brand href={layout.home} />
            </div>
            <p className="admin-crumbs">
              <Link to={layout.home}>{text.campusWorkspace}</Link>
              {layout.current && (
                <>
                  <i className="bi bi-chevron-right" aria-hidden="true" />
                  <span>{layout.current.label}</span>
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
                loading={layout.loggingOut}
                onClick={layout.logout}
                title={text.logout}
                aria-label={text.logout}
              >
                {!layout.loggingOut && <i className="bi bi-box-arrow-right" aria-hidden="true" />}
              </Button>
            </div>
          </div>
        </header>

        <main id="admin-main" ref={layout.main} className="admin-main" tabIndex={-1}>
          {layout.logoutError && (
            <div className="admin-container admin-logout-error">
              <Alert variant="danger" role="alert">
                {layout.logoutError}
              </Alert>
            </div>
          )}
          <div key={layout.pathname} className="admin-outlet">
            {children}
          </div>
        </main>

        <footer className="admin-footer">
          <div className="admin-container">{text.footer}</div>
        </footer>
      </div>

      <nav className="admin-tabbar" aria-label={text.workspace}>
        {layout.items
          .filter((item) => tabSections.includes(item.id))
          .map((item) => (
            <NavLink key={item.id} to={item.href} className="admin-tab">
              <NavIcon item={item} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        <button
          type="button"
          className={layout.current && !tabSections.includes(layout.current.id) ? 'admin-tab active' : 'admin-tab'}
          aria-haspopup="dialog"
          onClick={() => layout.menu.current?.showModal()}
        >
          <span className="admin-tab-icon">
            <i className="bi bi-three-dots" aria-hidden="true" />
          </span>
          <span>{text.more}</span>
        </button>
      </nav>

      <dialog
        ref={layout.menu}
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
              onClick={() => layout.menu.current?.close()}
            >
              <i className="bi bi-x-lg" aria-hidden="true" />
            </button>
          </div>
          <nav aria-label={text.menu}>
            <ul className="admin-menu-list" role="list">
              {layout.items.map((item) => (
                <li key={item.id}>
                  <NavLink to={item.href} className="admin-menu-link" onClick={() => layout.menu.current?.close()}>
                    <NavIcon item={item} />
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="admin-menu-foot">
            <Button variant="outline-secondary" loading={layout.loggingOut} onClick={layout.logout}>
              {!layout.loggingOut && <i className="bi bi-box-arrow-right" aria-hidden="true" />}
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
      {(['workspace', 'tools'] as const)
        .filter((group) => items.some((item) => item.group === group))
        .map((group) => (
          <div key={group} className="admin-nav-group">
            <p className="admin-nav-caption">{labels[group]}</p>
            <ul role="list">
              {items
                .filter((item) => item.group === group)
                .map((item) => (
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
