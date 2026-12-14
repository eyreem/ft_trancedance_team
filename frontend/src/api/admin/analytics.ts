import { apiUrl } from '../http';

export type CampusReport = {
  from: string;
  to: string;
  bookings: number;
  cancelled: number;
  cancellationRate: number;
  occupiedHours: number;
  utilization: number;
  daily: { date: string; bookings: number; cancelled: number }[];
};

export const campusReportPath = (query: URLSearchParams) => `analytics/campus?${query}`;
export const userActivityPath = (id: string) => `analytics/users/${encodeURIComponent(id)}`;
export const reportExportUrl = (query: URLSearchParams) => apiUrl(`analytics/campus/export.csv?${query}`);
