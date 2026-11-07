import type { MouseEvent, ReactNode } from 'react';
import Brand from './Brand';

export type NavigationItem = {
  label: string;
  href: string;
  icon?: ReactNode;
  group?: 'workspace' | 'tools';
  badge?: number;
  mobile?: boolean;
};
type SidebarProps = {
  items: NavigationItem[];
  activeHref?: string;
  homeHref: string;
  onHome?: () => void;
  onLinkClick: (event: MouseEvent<HTMLAnchorElement>, href: string) => void;
  labels: {
    workspace: string;
    timezone: string;
    tools?: string;
    connection?: string;
  };
};

export default function Sidebar(properties: SidebarProps) {
  const { items, activeHref, homeHref, onHome, onLinkClick, labels } = properties;

  const groups = [
    {
      label: labels.workspace,
      items: items.filter((item) => item.group !== 'tools'),
    },
    {
      label: labels.tools ?? 'Tools',
      items: items.filter((item) => item.group === 'tools'),
    },
  ];
  return (
    <div className="sidebar-content">
      <Brand href={homeHref} onNavigate={onHome} />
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
                      onClick={(event) => onLinkClick(event, item.href)}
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
