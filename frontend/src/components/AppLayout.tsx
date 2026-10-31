import { useEffect, useId, useState, type MouseEvent, type ReactNode } from 'react';
import Brand from './Brand';
import Button from './Button';
import Icon from './Icon';

export type NavigationItem = {
  label: string;
  href: string;
  icon?: ReactNode;
  group?: 'workspace' | 'tools';
  badge?: number;
  mobile?: boolean;
};
type AppLayoutProps = {
  children: ReactNode;
  navigation: NavigationItem[];
  activeHref?: string;
  headerActions?: ReactNode;
  breadcrumb?: ReactNode;
  direction?: 'ltr' | 'rtl';
  onSelect?: (href: string) => void;
  labels?: {
    skip: string;
    menu: string;
    workspace: string;
    timezone: string;
    footer: string;
    tools?: string;
    connection?: string;
    more?: string;
  };
};

export default function AppLayout({
  children,
  navigation,
  activeHref,
  headerActions,
  breadcrumb,
  direction = 'ltr',
  onSelect,
  labels = {
    skip: 'Skip to content',
    menu: 'Toggle navigation',
    workspace: 'Workspace',
    timezone: 'Campus timezone',
    footer: 'BookIt · Campus room reservations',
  },
}: AppLayoutProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const id = useId();
  const homeHref = navigation[0]?.href ?? '/';
  const mobileItems = navigation.filter((item) => item.mobile);
  const groups = [
    { label: labels.workspace, items: navigation.filter((item) => item.group !== 'tools') },
    { label: labels.tools ?? 'Tools', items: navigation.filter((item) => item.group === 'tools') },
  ];

  useEffect(() => {
    if (menuOpen) {
      document.getElementById(`${id}-sidebar`)?.querySelector<HTMLAnchorElement>('nav a')?.focus();
    }
  }, [id, menuOpen]);

  function navigate(href: string) {
    onSelect?.(href);
    setMenuOpen(false);
    document.getElementById(`${id}-main`)?.focus();
  }

  function selectLink(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return;
    if (onSelect) {
      event.preventDefault();
      navigate(href);
    } else {
      setMenuOpen(false);
    }
  }

  function renderSidebar() {
    return (
      <div className="sidebar-content">
        <Brand href={homeHref} onNavigate={onSelect ? () => navigate(homeHref) : undefined} />
        <nav aria-label={labels.workspace}>
          {groups
            .filter((group) => group.items.length > 0)
            .map((group) => (
              <div key={group.label}>
                <p className="sidebar-caption">{group.label}</p>
                <ul className="list-unstyled d-grid gap-1 mb-0">
                  {group.items.map((item) => (
                    <li key={item.href}>
                      <a
                        href={item.href}
                        className={`sidebar-link ${item.href === activeHref ? 'active' : ''}`}
                        aria-current={item.href === activeHref ? 'page' : undefined}
                        onClick={(event) => selectLink(event, item.href)}
                      >
                        {item.icon}
                        {item.label}
                        {Boolean(item.badge) && <span className="nav-count">{item.badge}</span>}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
        </nav>
        <div className="sidebar-timezone">
          <span>{labels.connection ?? labels.timezone}</span>
          <strong>Africa/Casablanca</strong>
        </div>
      </div>
    );
  }

  return (
    <div className="app-layout" dir={direction}>
      <a className="skip-link" href={`#${id}-main`}>
        {labels.skip}
      </a>
      <div className="layout-header">
        <header className={`bookit-header ${breadcrumb ? 'has-breadcrumb' : ''}`}>
          <div className="header-brand">
            <Brand href={homeHref} onNavigate={onSelect ? () => navigate(homeHref) : undefined} />
          </div>
          {breadcrumb && <div className="header-location">{breadcrumb}</div>}
          <div className="header-actions">{headerActions}</div>
          <Button
            variant="secondary"
            id={`${id}-toggle`}
            aria-label={labels.menu}
            className="icon-button mobile-menu-button"
            aria-expanded={menuOpen}
            aria-controls={`${id}-sidebar`}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <Icon name="menu" />
          </Button>
        </header>
      </div>
      <aside
        id={`${id}-sidebar`}
        className={`layout-sidebar ${menuOpen ? 'is-open' : ''}`}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setMenuOpen(false);
            document.getElementById(`${id}-toggle`)?.focus();
          }
        }}
      >
        {renderSidebar()}
      </aside>
      <main id={`${id}-main`} className="layout-main" tabIndex={-1}>
        {children}
      </main>
      <div className="layout-footer">
        <footer className="bookit-footer">
          <span>{labels.footer}</span>
        </footer>
      </div>
      {mobileItems.length > 0 && (
        <nav className="mobile-navigation" aria-label={labels.workspace}>
          {mobileItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={item.href === activeHref ? 'page' : undefined}
              onClick={(event) => selectLink(event, item.href)}
            >
              {item.icon}
              <span>{item.label}</span>
            </a>
          ))}
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls={`${id}-sidebar`}
            onClick={() => {
              setMenuOpen(!menuOpen);
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
          >
            <Icon name="menu" />
            <span>{labels.more ?? labels.menu}</span>
          </button>
        </nav>
      )}
    </div>
  );
}
