import type { ReactNode } from 'react';
import { NavLink } from 'react-router';
import Brand from './Brand';

export type NavigationItem = {
  label: string;
  href: string;
  icon?: ReactNode;
  group?: 'workspace' | 'tools';
  badge?: number;
};
type SidebarProps = {
  items: NavigationItem[];
  homeHref: string;
  onSelect?: () => void;
  labels: {
    workspace: string;
    tools: string;
    connection: string;
  };
};

export default function Sidebar(properties: SidebarProps)
{
  const { items, homeHref, onSelect, labels } = properties;

  const groups = [
    {
      label: labels.workspace,
      items: items.filter((item) => item.group !== 'tools'),
    },
    {
      label: labels.tools,
      items: items.filter((item) => item.group === 'tools'),
    },
  ];
  return (
    <div className="sidebar-content">
      <Brand href={homeHref} onClick={onSelect} />
      <nav aria-label={labels.workspace}>
        {groups
          .filter((group) => group.items.length > 0)
          .map((group) => (
            <div key={group.label}>
              <p className="sidebar-caption">{group.label}</p>
              <ul className="list-unstyled p-0 d-grid gap-1 mb-0">
                {group.items.map((item) => (
                  <li key={item.href}>
                    <NavLink
                      to={item.href}
                      className={({ isActive }) =>
                      {
                        if (isActive) return 'sidebar-link active';
                        return 'sidebar-link';
                      }}
                      onClick={onSelect}
                    >
                      {item.icon}
                      {item.label}
                      {Boolean(item.badge) && <span className="nav-count">{item.badge}</span>}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
      </nav>
      <div className="sidebar-timezone">
        <span>{labels.connection}</span>
        <strong>Africa/Casablanca</strong>
      </div>
    </div>
  );
}
