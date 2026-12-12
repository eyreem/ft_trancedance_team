import type { ApiUser } from '../auth';
import { apiRequest } from './request';
export type { ApiUser } from '../auth';

type UserStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
type UserRole = 'student' | 'admin' | 'moderator';
export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  isPrimaryAdmin?: boolean;
  createdAt: string;
};

export type UserInput = Pick<AdminUser, 'name' | 'email' | 'role'> & { password?: string };

export const usersPath = 'admin/users';
const userPath = (id: string) => `${usersPath}/${encodeURIComponent(id)}`;

export function saveUser(values: UserInput, id?: string) {
  const body = {
    name: values.name.trim(),
    email: values.email.trim(),
    role: values.role.toUpperCase(),
    ...(!id ? { password: values.password } : {}),
  };
  return apiRequest<ApiUser>(id ? userPath(id) : usersPath, {
    method: id ? 'PATCH' : 'POST',
    body: JSON.stringify(body),
  });
}

export const approveUser = (id: string) => apiRequest(userPath(id) + '/approve', { method: 'PATCH' });
export const rejectUser = (id: string) => apiRequest(userPath(id) + '/reject', { method: 'PATCH' });
export const suspendUser = (id: string) => apiRequest(userPath(id) + '/suspend', { method: 'PATCH' });
export const reactivateUser = (id: string) => apiRequest(userPath(id) + '/reactivate', { method: 'PATCH' });
export const deleteUser = (id: string) => apiRequest(userPath(id), { method: 'DELETE' });

export function toAdminUser(user: ApiUser): AdminUser {
  const roles = { ADMIN: 'admin', MODERATOR: 'moderator', STUDENT: 'student' } as const;
  const statuses = {
    PENDING: 'pending',
    APPROVED: 'approved',
    REJECTED: 'rejected',
    SUSPENDED: 'suspended',
  } as const;
  return {
    ...user,
    name: user.name || user.email,
    role: roles[user.role],
    status: statuses[user.status],
  };
}

export async function getUser(id: string, options: RequestInit) {
  const result = await apiRequest<{ users: ApiUser[] }>(usersPath, options);
  const user = result.users.find((user) => user.id === id);
  if (!user) throw new Error('404');
  return toAdminUser(user);
}
