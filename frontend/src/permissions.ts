import type { ApiUser } from './api/auth';

export const roomAndBookingManagers: ApiUser['role'][] = ['ADMIN', 'MODERATOR'];

export function managementHome(role: ApiUser['role']) {
  return role === 'ADMIN' ? '/admin/dashboard' : '/admin/rooms';
}

export function canOpenManagementPage(role: ApiUser['role'], pathname: string) {
  if (role === 'ADMIN') return true;
  const section = pathname.split('/')[2];
  return role === 'MODERATOR' && (section === 'rooms' || section === 'reservations');
}
