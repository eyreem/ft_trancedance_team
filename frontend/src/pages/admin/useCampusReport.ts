import { useEffect, useState } from 'react';
import { apiRequest } from './adminApi';
import { io } from 'socket.io-client';
import { campusMidnight } from './adminHelpers';
import type { AdminRoom, Reservation } from './adminData';

type ReportRoom = Pick<AdminRoom, 'id' | 'name' | 'type'>;
export type ReportBooking = Pick<Reservation, 'id' | 'roomId' | 'startsAt' | 'status'>;
type CampusReport = {
  from: string;
  to: string;
  bookings: number;
  cancelled: number;
  cancellationRate: number;
  occupiedHours: number;
  utilization: number;
  daily: { date: string; bookings: number }[];
  byRoom: (ReportRoom & { occupiedHours: number; utilization: number })[];
};
type Snapshot = {
  report: CampusReport;
  rooms: ReportRoom[];
  bookings: ReportBooking[];
  total: number;
};

export function useCampusReport(
  enabled: boolean,
  start: string,
  end: string,
  type: string,
  roomId: string,
  day: string,
  page: number,
  retry: number,
) {
  const query = new URLSearchParams();
  if (start) query.set('from', campusMidnight(start));
  if (end) query.set('to', campusMidnight(end, 1));
  if (type) query.set('type', type);
  if (roomId) query.set('roomId', roomId);
  const search = query.toString();
  const key = JSON.stringify([search, day, page, retry]);
  const [result, setResult] = useState<{
    key: string;
    snapshot?: Snapshot;
    failure?: 'denied' | 'error';
  }>();
  const [connectedKey, setConnectedKey] = useState<string>();
  const current = enabled && result?.key === key ? result : undefined;
  const snapshot = current?.snapshot;

  useEffect(() => {
    if (!enabled) return;
    const socket = io({ withCredentials: true, autoConnect: false });
    let pending: AbortController | undefined;
    async function refresh() {
      pending?.abort();
      const controller = new AbortController();
      pending = controller;
      try {
        const [report, rooms]: [CampusReport, ReportRoom[]] = await Promise.all([
          apiRequest('analytics/campus?' + search, { signal: controller.signal }),
          apiRequest('rooms', { signal: controller.signal }),
        ]);
        const details = new URLSearchParams(search);
        let from = report.from;
        let to = report.to;
        if (report.daily.some((row) => row.date === day)) {
          const startOfDay = campusMidnight(day);
          const endOfDay = campusMidnight(day, 1);
          if (from < startOfDay) from = startOfDay;
          if (to > endOfDay) to = endOfDay;
        }
        details.set('from', from);
        details.set('to', to);
        details.set('page', String(page));
        const { items, total } = await apiRequest('bookings?' + details, {
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setResult({ key, snapshot: { report, rooms, bookings: items, total } });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          const denied =
            error instanceof Error &&
            ['401', '403', 'UNAUTHENTICATED', 'FORBIDDEN'].includes(error.message);
          setResult({ key, failure: denied ? 'denied' : 'error' });
        }
      }
    }
    socket.on('campus.sync', () => {
      setConnectedKey(key);
      void refresh();
    });
    socket.on('admin.changed', refresh);
    socket.on('disconnect', () => {
      setConnectedKey(undefined);
      void refresh();
    });
    socket.on('connect_error', () => setConnectedKey(undefined));
    socket.connect();
    void refresh();
    return () => {
      socket.off();
      socket.disconnect();
      pending?.abort();
    };
  }, [enabled, search, day, page, key]);

  // Pin exports to the exact interval returned by the server for this snapshot.
  if (snapshot) {
    query.set('from', snapshot.report.from);
    query.set('to', snapshot.report.to);
  }
  return {
    snapshot,
    failure: current?.failure,
    connected: enabled && connectedKey === key,
    search: query.toString(),
  };
}
