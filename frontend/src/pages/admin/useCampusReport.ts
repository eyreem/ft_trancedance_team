import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { campusTimezone } from './adminHelpers';
import type { AdminRoom, Reservation } from './adminData';

type Room = Pick<AdminRoom, 'id' | 'name' | 'type'>;
type Booking = Pick<Reservation, 'id' | 'roomId' | 'startsAt' | 'status'>;
type Report = {
  from: string; to: string; bookings: number; cancelled: number;
  cancellationRate: number; occupiedHours: number; utilization: number;
  daily: { date: string; bookings: number }[];
  byRoom: (Room & { occupiedHours: number; utilization: number })[];
};
type Snapshot = { report: Report; rooms: Room[]; bookings: Booking[]; total: number };

function midnight(day: string, daysLater = 0) {
  const utc = Date.parse(day + 'T00:00:00Z') + daysLater * 86400000;
  const offset = new Intl.DateTimeFormat('en', {
    timeZone: campusTimezone, timeZoneName: 'shortOffset',
  }).formatToParts(utc).find(part => part.type === 'timeZoneName')?.value;
  // Casablanca midnight is either UTC or UTC+1, including on transition days.
  return new Date(utc - (offset === 'GMT+1' ? 3600000 : 0)).toISOString();
}

export function useCampusReport(enabled: boolean, start: string, end: string,
  type: string, roomId: string, day: string, page: number, retry: number) {
  const query = new URLSearchParams();
  if (start) query.set('from', midnight(start));
  if (end) query.set('to', midnight(end, 1));
  if (type) query.set('type', type);
  if (roomId) query.set('roomId', roomId);
  const search = query.toString();
  const key = JSON.stringify([search, day, page, retry]);
  const [result, setResult] = useState<{
    key: string; snapshot?: Snapshot; failure?: 'denied' | 'error';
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
      async function read<T>(path: string): Promise<T> {
        const response = await fetch('/campus-api/' + path, {
          signal: controller.signal, cache: 'no-store', credentials: 'same-origin',
        });
        if (!response.ok) throw new Error(String(response.status));
        return response.json();
      }
      try {
        const [report, rooms] = await Promise.all([
          read<Report>('analytics/campus?' + search), read<Room[]>('rooms'),
        ]);
        const details = new URLSearchParams(search);
        let from = report.from;
        let to = report.to;
        if (report.daily.some(row => row.date === day)) {
          const startOfDay = midnight(day);
          const endOfDay = midnight(day, 1);
          if (from < startOfDay) from = startOfDay;
          if (to > endOfDay) to = endOfDay;
        }
        details.set('from', from);
        details.set('to', to);
        details.set('page', String(page));
        const { items, total } = await read<{ items: Booking[]; total: number }>('bookings?' + details);
        if (!controller.signal.aborted) {
          setResult({ key, snapshot: { report, rooms, bookings: items, total } });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          const denied = error instanceof Error && ['401', '403'].includes(error.message);
          setResult({ key, failure: denied ? 'denied' : 'error' });
        }
      }
    }
    socket.on('campus.sync', () => { setConnectedKey(key); void refresh(); });
    socket.on('admin.changed', refresh);
    socket.on('disconnect', () => { setConnectedKey(undefined); void refresh(); });
    socket.on('connect_error', () => setConnectedKey(undefined));
    socket.connect();
    void refresh();
    return () => { socket.off(); socket.disconnect(); pending?.abort(); };
  }, [enabled, search, day, page, key]);

  // Pin exports to the exact interval returned by the server for this snapshot.
  if (snapshot) {
    query.set('from', snapshot.report.from);
    query.set('to', snapshot.report.to);
  }
  return { snapshot, failure: current?.failure, connected: enabled && connectedKey === key, search: query.toString() };
}
