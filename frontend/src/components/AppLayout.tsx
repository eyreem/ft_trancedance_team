import { useEffect, useId, useState, type MouseEvent, type ReactNode } from 'react';
import Brand from './Brand';
import Button from './Button';
import Icon from './Icon';
import Sidebar, { type NavigationItem } from './Sidebar';

export type { NavigationItem } from './Sidebar';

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

type MenuControl = {
  buttonId: string;
  sidebarId: string;
  open: boolean;
  label: string;
  onToggle: () => void;
};

export default function AppLayout(properties: AppLayoutProps) {
  const {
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
  } = properties;
  const [menuOpen, setMenuOpen] = useState(false);
  const id = useId();
  const homeHref = navigation[0]?.href ?? '/';
  const mobileItems = navigation.filter((item) => item.mobile);
  const menu: MenuControl = {
    buttonId: `${id}-toggle`,
    sidebarId: `${id}-sidebar`,
    open: menuOpen,
    label: labels.menu,
    onToggle: () => setMenuOpen(!menuOpen),
  };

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
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return;
    }
    if (onSelect) {
      event.preventDefault();
      navigate(href);
    } else {
      setMenuOpen(false);
    }
  }

  return (
    <div className="app-layout" dir={direction}>
      <a className="skip-link" href={`#${id}-main`}>
        {labels.skip}
      </a>

      <Header
        homeHref={homeHref}
        onHome={onSelect ? () => navigate(homeHref) : undefined}
        breadcrumb={breadcrumb}
        menu={menu}
      >
        {headerActions}
      </Header>

      <aside
        id={menu.sidebarId}
        className={`layout-sidebar ${menuOpen ? 'is-open' : ''}`}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setMenuOpen(false);
            document.getElementById(menu.buttonId)?.focus();
          }
        }}
      >
        <Sidebar
          items={navigation}
          activeHref={activeHref}
          homeHref={homeHref}
          onHome={onSelect ? () => navigate(homeHref) : undefined}
          onLinkClick={selectLink}
          labels={labels}
        />
      </aside>

      <main id={`${id}-main`} className="layout-main" tabIndex={-1}>
        {children}
      </main>

      <Footer>{labels.footer}</Footer>

      {mobileItems.length > 0 && (
        <MobileNavigation
          items={mobileItems}
          activeHref={activeHref}
          onSelect={selectLink}
          label={labels.workspace}
          moreLabel={labels.more ?? labels.menu}
          menu={menu}
        />
      )}
    </div>
  );
}

type HeaderProps = {
  homeHref: string;
  onHome?: () => void;
  breadcrumb?: ReactNode;
  children?: ReactNode;
  menu: MenuControl;
};

function Header(properties: HeaderProps) {
  const { homeHref, onHome, breadcrumb, children, menu } = properties;

  return (
    <div className="layout-header">
      <header className={`bookit-header ${breadcrumb ? 'has-breadcrumb' : ''}`}>
        <div className="header-brand">
          <Brand href={homeHref} onNavigate={onHome} />
        </div>
        {breadcrumb && <div className="header-location">{breadcrumb}</div>}
        <div className="header-actions">{children}</div>
        <Button
          variant="secondary"
          id={menu.buttonId}
          aria-label={menu.label}
          className="icon-button mobile-menu-button"
          aria-expanded={menu.open}
          aria-controls={menu.sidebarId}
          onClick={menu.onToggle}
        >
          <Icon name="menu" />
        </Button>
      </header>
    </div>
  );
}

function Footer(properties: { children: ReactNode }) {
  return (
    <div className="layout-footer">
      <footer className="bookit-footer">
        <span>{properties.children}</span>
      </footer>
    </div>
  );
}

type MobileNavigationProps = {
  items: NavigationItem[];
  activeHref?: string;
  onSelect: (event: MouseEvent<HTMLAnchorElement>, href: string) => void;
  label: string;
  moreLabel: string;
  menu: MenuControl;
};

function MobileNavigation(properties: MobileNavigationProps) {
  const { items, activeHref, onSelect, label, moreLabel, menu } = properties;

  return (
    <nav className="mobile-navigation" aria-label={label}>
      {items.map((item) => (
        <a
          key={item.href}
          href={item.href}
          aria-current={item.href === activeHref ? 'page' : undefined}
          onClick={(event) => onSelect(event, item.href)}
        >
          {item.icon}
          <span>{item.label}</span>
        </a>
      ))}
      <button
        type="button"
        aria-expanded={menu.open}
        aria-controls={menu.sidebarId}
        onClick={() => {
          menu.onToggle();
          window.scrollTo({ top: 0, behavior: 'instant' });
        }}
      >
        <Icon name="menu" />
        <span>{moreLabel}</span>
      </button>
    </nav>
  );
}
