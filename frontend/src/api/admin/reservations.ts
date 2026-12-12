import { collectPages, type Booking } from '../student';
import { apiRequest } from './request';
import type { AdminRoom } from './rooms';

export type ApiBooking = Booking & {
  userId: string | null;
  roomType: 'study' | 'meeting';
  apiKeyId?: string | null;
  user?: { name: string; email: string } | null;
  room: AdminRoom;
};

export const bookingsPath = (query: URLSearchParams) => `bookings?${query}`;
export const bookingPath = (id: string) => `bookings/${encodeURIComponent(id)}`;
export const bookingPolicyPath = 'bookings/policy';
export type BookingLimits = { dailyLimitPerType: number; weeklyLimitPerType: number };
export const updateBookingLimits = (daily: number, weekly: number) =>
  apiRequest('bookings/limits', { method: 'PUT', body: JSON.stringify({ daily, weekly }) });

export const cancelReservation = (id: string) => apiRequest(bookingPath(id) + '/cancel', { method: 'PATCH' });

export function getAllBookings(search = 'bookings', options: RequestInit = {}) {
  return collectPages<ApiBooking>(search || 'bookings', options, apiRequest);
}
