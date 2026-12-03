import { adminLayoutText } from '../../i18n/admin/adminLayout';
import type { Language } from '../../i18n/languages';

export type AdminSection =
  | 'overview'
  | 'applications'
  | 'users'
  | 'rooms'
  | 'reservations'
  | 'analytics'
  | 'importExport'
  | 'apiAccess'
  | 'notifications';

export type AdminNavItem = {
  id: AdminSection;
  href: string;
  label: string;
  icon: string;
  group: 'workspace' | 'tools';
};

export function adminNavigation(language: Language): AdminNavItem[] {
  const text = adminLayoutText[language];
  const item = (id: AdminSection, label: string, icon: string, group: AdminNavItem['group']) =>
    ({ id, href: `/admin/${id}`, label, icon, group });

  return [
    item('overview', text.overview, 'grid-1x2', 'workspace'),
    item('applications', text.navApplications, 'person-check', 'workspace'),
    item('users', text.people, 'people', 'workspace'),
    item('rooms', text.navRooms, 'door-closed', 'workspace'),
    item('reservations', text.reservations, 'calendar-event', 'workspace'),
    item('analytics', text.reports, 'bar-chart', 'workspace'),
    item('importExport', text.imports, 'upload', 'tools'),
    item('apiAccess', text.apiAccess, 'key', 'tools'),
    item('notifications', text.navNotifications, 'bell', 'tools'),
  ];
}
