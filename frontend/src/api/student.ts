import { request } from './http';

export type ApiRoom = {
  id: string;
  name: string;
  location: string;
  capacity: number;
  type: 'study' | 'meeting';
  active: boolean;
  availableHours: number[];
  imageUrl?: string | null;
  pdfUrl?: string | null;
  pdfName?: string | null;
};

export type Page<T> = { items: T[]; total: number; page: number; pageSize: number };

export type Slot = {
  startsAt: string;
  endsAt: string;
  localStart: string;
  localEnd: string;
  available: boolean;
  bookable: boolean;
  reason: string | null;
  remainingPlaces: number;
};

export type Availability = {
  roomId: string;
  userId: string | null;
  date: string;
  timezone: string;
  week: { startsAt: string; endsAt: string };
  usage: {
    used: { meeting: number; study: number };
    dailyLimitPerType: number;
    weeklyLimitPerType: number;
    days: { date: string; meeting: number; study: number; blocked: boolean }[];
  } | null;
  slots: Slot[];
};

export type Booking = {
  id: string;
  roomId: string;
  startsAt: string;
  endsAt: string;
  createdAt: string;
  cancelledAt: string | null;
  cancellationReason?: string | null;
  status: 'confirmed' | 'cancelled';
};

export type BookingWithRoom = Booking & { room: ApiRoom };

export const roomPath = (id: string) => 'rooms/' + encodeURIComponent(id);
export const availabilityPath = (id: string, date: string) => roomPath(id) + '/availability?' + new URLSearchParams({ date });

export function createBooking(roomId: string, startsAt: string) {
  return request<Booking>('bookings', { method: 'POST', body: JSON.stringify({ roomId, startsAt }) });
}

export function cancelBooking(id: string) {
  return request<Booking>('bookings/' + encodeURIComponent(id) + '/cancel', { method: 'PATCH' });
}

export async function collectPages<T>(
  path: string,
  options: RequestInit,
  load: (path: string, options: RequestInit) => Promise<Page<T>> = request,
) {
  const [endpoint, search] = path.split('?');
  const query = new URLSearchParams(search);
  query.set('pageSize', '100');
  const items: T[] = [];
  for (let page = 1; ; page++) {
    query.set('page', String(page));
    const result = await load(endpoint + '?' + query, options);
    items.push(...result.items);
    if (!result.items.length || items.length >= result.total) return items;
  }
}

export const listBookings = (path: string, options: RequestInit) => collectPages<BookingWithRoom>(path, options);

export type ApiNotification = {
  id: string;
  isRead: boolean;
  createdAt: string;
  type: string;
  data: {
    userName?: string;
    roomName?: string;
    fileName?: string;
    keyName?: string;
    reason?: string;
    startsAt?: string;
    endsAt?: string;
    count?: number;
    cancelledCount?: number;
    daily?: number;
    weekly?: number;
  };
};

export function markAllNotificationsRead() {
  return request('notifications/read-all', { method: 'PATCH' });
}

export function markNotificationRead(id: string) {
  return request<ApiNotification>('notifications/' + encodeURIComponent(id) + '/read', { method: 'PATCH' });
}

export type PersonalAnalytics = {
  from: string;
  to: string;
  bookings: number;
  cancelled: number;
  cancellationRate: number;
  patterns: { type: string; confirmed: number; cancelled: number; completed: number; reservedHours: number }[];
};
