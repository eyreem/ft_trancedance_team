import { useContext } from 'react';
import { ApiError, request } from '../../api/http';
import { useApiQuery } from '../../hooks/useApiQuery';
import { SessionContext } from '../../Session';
import type { AdminRoom, AdminUser } from './adminData';
import { downloadFile } from './adminHelpers';

export type ApiUser = {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'STUDENT';
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  isPrimaryAdmin?: boolean;
  createdAt: string;
};

export type ApiBooking = {
  id: string;
  userId: string | null;
  roomId: string;
  roomType: 'study' | 'meeting';
  apiKeyId?: string | null;
  user?: { name: string; email: string } | null;
  startsAt: string;
  endsAt: string;
  createdAt: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'rejected';
  reviewReason?: string | null;
  room: AdminRoom;
};

export async function apiRequest<T>(path: string, options: RequestInit = {}) {
  try {
    return await request<T>(path, options);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    let message = error.code || String(error.status);
    if (error.status === 400 && error.details.length) {
      message = error.details.map((item) => item.message).join(' · ');
    }
    throw new Error(message);
  }
}

export function useAdminData<T>(
  path: string,
  load: (path: string, options: RequestInit) => Promise<T> = apiRequest<T>,
) {
  const revision = useContext(SessionContext)?.revision ?? 0;
  const result = useApiQuery<T>(path, load, revision);
  return { ...result, error: result.error?.message ?? '' };
}

export function toAdminUser(user: ApiUser): AdminUser {
  const roles = { ADMIN: 'admin', STUDENT: 'student' } as const;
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

export async function getAllBookings(
  search = '',
  options: RequestInit = {},
): Promise<ApiBooking[]> {
  const query = new URLSearchParams(search === 'bookings' ? '' : search.replace(/^bookings\?/, ''));
  query.set('pageSize', '100');
  const bookings: ApiBooking[] = [];
  let page = 1;
  let result: { items: ApiBooking[]; total: number };
  do {
    query.set('page', String(page++));
    result = await apiRequest<{ items: ApiBooking[]; total: number }>(`bookings?${query}`, options);
    bookings.push(...result.items);
  } while (result.items.length > 0 && bookings.length < result.total);
  return bookings;
}

export async function exportRooms(format: 'csv' | 'json') {
  const response = await fetch(`/campus-api/rooms/export?format=${format}`);
  if (!response.ok) throw new Error(String(response.status));
  downloadFile(
    `bookit-rooms.${format}`,
    await response.text(),
    format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json',
  );
}
