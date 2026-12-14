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
  const links: AdminNavItem[] = [
    { id: 'dashboard', href: '/admin/dashboard', label: text.dashboard, icon: 'bar-chart' },
    { id: 'users', href: '/admin/users', label: text.users, icon: 'people' },
    { id: 'rooms', href: '/admin/rooms', label: text.navRooms, icon: 'door-closed' },
    { id: 'reservations', href: '/admin/reservations', label: text.reservations, icon: 'calendar-event' },
    { id: 'importExport', href: '/admin/importExport', label: text.imports, icon: 'upload' },
    { id: 'apiAccess', href: '/admin/apiAccess', label: text.apiAccess, icon: 'key' },
  ];
  return role === 'MODERATOR' ? links.filter((link) => link.id === 'rooms' || link.id === 'reservations') : links;
}
