import { apiUrl } from '../http';

export type CampusReport = {
  from: string;
  to: string;
  bookings: number;
  cancelled: number;
  cancellationRate: number;
  occupiedHours: number;
  utilization: number;
  daily: { date: string; bookings: number }[];
  byRoom: { id: string; name: string; utilization: number }[];
};

export const campusReportPath = (query: URLSearchParams) => `analytics/campus?${query}`;
export const userActivityPath = (id: string) => `analytics/users/${encodeURIComponent(id)}`;
export const reportExportUrl = (format: 'csv' | 'json', query: string) => apiUrl(`analytics/campus/export.${format}?${query}`);
