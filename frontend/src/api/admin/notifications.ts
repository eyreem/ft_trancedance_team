import type { ApiNotification } from '../student';
import { apiRequest } from './request';

export type AdminNotification = ApiNotification;
export const notificationsPath = 'notifications?page=1&pageSize=10';
export const deleteNotification = (id: string) => apiRequest(`notifications/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const markNotificationRead = (id: string) => apiRequest(`notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
export const markAllNotificationsRead = () => apiRequest('notifications/read-all', { method: 'PATCH' });
