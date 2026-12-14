import type { ApiUser } from '../../api/auth';
import type { Language } from '../../language/languages';
import { adminLayoutText } from '../../language/translations/admin/adminLayout';

export type AdminSection =
  | 'dashboard'
  | 'users'
  | 'rooms'
  | 'reservations'
  | 'importExport'
  | 'apiAccess';

type AdminNavItem = {
  id: AdminSection;
  href: string;
  label: string;
  icon: string;
};

export function getMenuLinks(language: Language, role: ApiUser['role'] = 'ADMIN'): AdminNavItem[] {
  const text = adminLayoutText[language];
  const dashboard: AdminNavItem = { id: 'dashboard', href: '/admin/dashboard', label: text.dashboard, icon: 'bar-chart' };
  const users: AdminNavItem = { id: 'users', href: '/admin/users', label: text.users, icon: 'people' };
  const rooms: AdminNavItem = { id: 'rooms', href: '/admin/rooms', label: text.navRooms, icon: 'door-closed' };
  const reservations: AdminNavItem = { id: 'reservations', href: '/admin/reservations', label: text.reservations, icon: 'calendar-event' };
  const importExport: AdminNavItem = { id: 'importExport', href: '/admin/importExport', label: text.imports, icon: 'upload' };
  const apiAccess: AdminNavItem = { id: 'apiAccess', href: '/admin/apiAccess', label: text.apiAccess, icon: 'key' };

  if (role === 'MODERATOR') {
    return [rooms, reservations];
  }

  return [dashboard, users, rooms, reservations, importExport, apiAccess];
}
