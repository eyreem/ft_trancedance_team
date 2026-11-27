import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import Brand from './Brand';
import Sidebar, { type NavigationItem } from './Sidebar';

export type { NavigationItem } from './Sidebar';

type AppLayoutProps = {
  children: ReactNode;
  navigation: NavigationItem[];
  headerActions?: ReactNode;
  breadcrumb?: ReactNode;
  direction?: 'ltr' | 'rtl';
  labels: {
    menu: string;
    closeMenu: string;
    workspace: string;
    footer: string;
    tools: string;
    connection: string;
  };
};

export default function AppLayout(properties: AppLayoutProps)
{
  const { children, navigation, headerActions, breadcrumb, direction = 'ltr', labels } = properties;
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    if (menuOpen && window.matchMedia('(max-width: 767px)').matches) {
      closeButton.current?.focus({ preventScroll: true });
    }
  }, [menuOpen]);

  function closeMenu() {
    setMenuOpen(false);
    menuButton.current?.focus({ preventScroll: true });
  }
  let homeHref = '/';
  let headerClass = 'bookit-header';
  let sidebarClass = 'layout-sidebar';

  if (navigation.length > 0) homeHref = navigation[0].href;
  if (breadcrumb) headerClass += ' has-breadcrumb';
  if (menuOpen) sidebarClass += ' is-open';

  return (
    <div
      className="app-layout"
      dir={direction}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && menuOpen) closeMenu();
      }}
    >
      <div className="layout-header">
        <header className={headerClass}>
          <div className="header-brand">
            <Brand href={homeHref} onClick={() => setMenuOpen(false)} />
          </div>
          {breadcrumb && <div className="header-location">{breadcrumb}</div>}
          <div className="header-actions">{headerActions}</div>
          <button
            ref={menuButton}
            type="button"
            title={labels.menu}
            aria-label={labels.menu}
            aria-expanded={menuOpen}
            aria-controls="bookit-navigation"
            className="btn btn-outline-secondary icon-button mobile-menu-button"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <i className="bi bi-list" aria-hidden="true" />
          </button>
        </header>
      </div>
      <aside
        id="bookit-navigation"
        className={sidebarClass}
        onBlur={(event) => {
          const outsideSidebar = !event.currentTarget.contains(event.relatedTarget);
          if (outsideSidebar) setMenuOpen(false);
        }}
      >
        <div className="mobile-sidebar-header">
          <Brand href={homeHref} onClick={() => setMenuOpen(false)} />
          <button
            ref={closeButton}
            type="button"
            className="btn btn-outline-light icon-button"
            title={labels.closeMenu}
            aria-label={labels.closeMenu}
            onClick={closeMenu}
          >
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        </div>
        <Sidebar
          items={navigation}
          homeHref={homeHref}
          onSelect={() => setMenuOpen(false)}
          labels={labels}
        />
      </aside>
      <main className="layout-main">{children}</main>
      <div className="layout-footer">
        <footer className="bookit-footer">{labels.footer}</footer>
      </div>
    </div>
  );
}
