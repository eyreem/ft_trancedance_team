import { useState, type ReactNode } from 'react';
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
  let homeHref = '/';
  let headerClass = 'bookit-header';
  let sidebarClass = 'layout-sidebar';

  if (navigation.length > 0) homeHref = navigation[0].href;
  if (breadcrumb) headerClass += ' has-breadcrumb';
  if (menuOpen) sidebarClass += ' is-open';

  return (
    <div className="app-layout" dir={direction}>
      <div className="layout-header">
        <header className={headerClass}>
          <div className="header-brand">
            <Brand href={homeHref} onClick={() => setMenuOpen(false)} />
          </div>
          {breadcrumb && <div className="header-location">{breadcrumb}</div>}
          <div className="header-actions">{headerActions}</div>
          <button
            type="button"
            title={labels.menu}
            aria-label={labels.menu}
            aria-expanded={menuOpen}
            className="btn btn-outline-secondary icon-button mobile-menu-button"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <i className="bi bi-list" aria-hidden="true" />
          </button>
        </header>
      </div>
      <aside className={sidebarClass}>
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
