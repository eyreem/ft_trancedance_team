import type { ApiUser } from '../../api/auth';
import { collectPages, type Booking } from '../../api/student';
import { useContext } from 'react';
import { ApiError, apiUrl, request } from '../../api/http';
import { useApiQuery } from '../../hooks/useApiQuery';
import { SessionContext } from '../../Session';
import type { AdminRoom, AdminUser } from './adminData';
import { downloadFile } from './adminHelpers';

export type { ApiUser } from '../../api/auth';

export type ApiBooking = Booking & {
  userId: string | null;
  roomType: 'study' | 'meeting';
  apiKeyId?: string | null;
  user?: { name: string; email: string } | null;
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

export function getAllBookings(search = 'bookings', options: RequestInit = {}) {
  return collectPages<ApiBooking>(search || 'bookings', options, apiRequest);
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

export function uploadRoomMedia(roomId: string, kind: 'image' | 'pdf', file: File, onProgress: (value: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const upload = new XMLHttpRequest();
    upload.open('POST', apiUrl(`rooms/${roomId}/media/${kind}`));
    upload.responseType = 'json';
    upload.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100));
    };
    upload.onload = () => {
      if (upload.status >= 200 && upload.status < 300) resolve();
      else reject(new Error(upload.response?.code || String(upload.status)));
    };
    upload.onerror = () => reject(new Error('Failed to fetch'));
    const form = new FormData();
    form.append('file', file);
    upload.send(form);
  });
}
