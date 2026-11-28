import { useContext, useEffect, useState } from 'react';
import { StudentSession } from '../student/StudentSession';
import type { AdminRoom, AdminUser, Reservation } from './adminData';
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
  startsAt: string;
  endsAt: string;
  createdAt: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'rejected';
  reviewReason?: string | null;
  room: AdminRoom;
};

export async function apiRequest(path: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers);
  if (typeof options.body === 'string') headers.set('Content-Type', 'application/json');
  const response = await fetch(`/campus-api/${path}`, {
    ...options,
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
  });
  if (!response.ok) {
    let message = String(response.status);
    if (response.headers.get('content-type')?.includes('json')) {
      const error = await response.json();
      message = error.code || error.message || message;
      if (response.status === 400 && error.details?.length) {
        message = error.details.map((item: { message: string }) => item.message).join(' · ');
      }
    }
    throw new Error(message);
  }
  if (response.status === 204) return;
  return response.json();
}

export function useAdminData<T>(path: string, load = apiRequest) {
  const revision = useContext(StudentSession)?.revision ?? 0;
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{
    path: string;
    data?: T;
    error?: string;
  }>();
  const current = result?.path === path ? result : undefined;

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    load(path, { signal: controller.signal })
      .then((result: T) => {
        if (!controller.signal.aborted) setResult({ path, data: result });
      })
      .catch((error: Error) => {
        if (!controller.signal.aborted) setResult({ path, error: error.message });
      });
    return () => controller.abort();
  }, [path, version, revision, load]);

  function reload() {
    setVersion((value) => value + 1);
  }
  return {
    data: current?.data,
    loading: Boolean(path) && !current,
    error: current?.error ?? '',
    reload,
  };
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
    result = await apiRequest(`bookings?${query}`, options);
    bookings.push(...result.items);
  } while (result.items.length > 0 && bookings.length < result.total);
  return bookings;
}

export function toReservation(booking: ApiBooking, student = ''): Reservation {
  const completed = booking.status === 'confirmed' && Date.parse(booking.endsAt) <= Date.now();
  return {
    ...booking,
    userId: booking.userId ?? '',
    student,
    status: completed ? 'completed' : booking.status,
  };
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
