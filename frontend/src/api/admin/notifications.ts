import type { ApiNotification } from '../student';
import { apiRequest } from './request';

export type AdminNotification = ApiNotification;
export const notificationsPath = 'notifications?page=1&pageSize=10';
export const markAllNotificationsRead = () => apiRequest('notifications/read-all', { method: 'PATCH' });
