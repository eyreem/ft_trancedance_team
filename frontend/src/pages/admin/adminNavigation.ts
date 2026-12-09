import type { ApiUser } from '../../api/auth';
import { canOpenManagementPage } from '../../permissions';
import { adminLayoutText } from '../../i18n/admin/adminLayout';
import type { Language } from '../../i18n/languages';

export type AdminSection =
  | 'dashboard'
  | 'users'
  | 'rooms'
  | 'reservations'
  | 'importExport'
  | 'apiAccess';

export type AdminNavItem = {
  id: AdminSection;
  href: string;
  label: string;
  icon: string;
  group: 'workspace' | 'tools';
};

export function adminNavigation(language: Language, role: ApiUser['role'] = 'ADMIN'): AdminNavItem[] {
  const text = adminLayoutText[language];
  const item = (id: AdminSection, label: string, icon: string, group: AdminNavItem['group']) =>
    ({ id, href: `/admin/${id}`, label, icon, group });

  return [
    item('dashboard', text.dashboard, 'bar-chart', 'workspace'),
    item('users', text.users, 'people', 'workspace'),
    item('rooms', text.navRooms, 'door-closed', 'workspace'),
    item('reservations', text.reservations, 'calendar-event', 'workspace'),
    item('importExport', text.imports, 'upload', 'tools'),
    item('apiAccess', text.apiAccess, 'key', 'tools'),
  ].filter((item) => canOpenManagementPage(role, item.href));
}
