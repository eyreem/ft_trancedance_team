import { useEffect, useState } from 'react';
import type { RoomInput } from '../../api/admin/rooms';
import { apiErrorMessage } from '../../i18n/apiErrors';
import { locales, type Language } from '../../i18n/languages';

import { campusTimezone } from '../../campusTime';
export { campusDate as dateKey, campusTimezone, campusMidnight } from '../../campusTime';

export const pageSize = 20;

export function errorCode(error: unknown, fallback: string)
{
  return error instanceof Error ? error.message : fallback;
}

export function errorText(code: string, language: Language)
{
  return apiErrorMessage(code, language) || code;
}

export function useNow()
{
  const [now, setNow] = useState(Date.now);

  useEffect(() =>
  {
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  return now;
}

export function formatDate(value: string, language: Language)
{
  let dateValue = value;
  if (value.length === 10) dateValue = `${value}T12:00:00Z`;
  const date = new Date(dateValue);
  if (!Number.isFinite(date.getTime())) return '—';
  const options: Intl.DateTimeFormatOptions = {
    timeZone: campusTimezone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  };

  if (value.length > 10) {
    options.hour = '2-digit';
    options.minute = '2-digit';
    options.hourCycle = 'h23';
  }

  return new Intl.DateTimeFormat(locales[language], options).format(date);
}

export function formatDay(value: string, language: Language)
{
  return new Intl.DateTimeFormat(locales[language], {
    timeZone: campusTimezone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  }).format(new Date(value));
}

export function formatTime(value: string, language: Language)
{
  return new Intl.DateTimeFormat(locales[language], {
    timeZone: campusTimezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(value));
}

type Cell = string | number | boolean;
function csvCell(value: Cell)
{
  let text = String(value);
  if (typeof value === 'string' && /^[\s]*[=+@\-\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function toCsv(headers: string[], rows: Cell[][])
{
  return [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
}

export function downloadFile(name: string, content: string, type: string)
{
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCsv(name: string, headers: string[], rows: Cell[][])
{
  downloadFile(name, '\uFEFF' + toCsv(headers, rows), 'text/csv;charset=utf-8');
}

export function downloadJson(name: string, data: unknown)
{
  downloadFile(name, JSON.stringify(data, null, 2), 'application/json');
}

function parseCsv(input: string): string[][]
{
  const text = input.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  let closedQuote = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"';
        index++;
      } else if (char === '"') {
        quoted = false;
        closedQuote = true;
      } else {
        cell += char;
      }
    } else if (char === ',' || char === '\n' || char === '\r') {
      row.push(cell);
      cell = '';
      closedQuote = false;
      if (char !== ',') {
        if (char === '\r' && text[index + 1] === '\n') index++;
        if (row.some((value) => value.trim())) rows.push(row);
        row = [];
      }
    } else if (char === '"') {
      if (cell || closedQuote) {
        throw new Error('invalidCsv');
      }
      quoted = true;
    } else {
      if (closedQuote) {
        throw new Error('invalidCsv');
      }
      cell += char;
    }
  }
  if (quoted) {
    throw new Error('invalidCsv');
  }
  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

type CsvIssue =
  'required' | 'invalidCapacity' | 'invalidType' | 'duplicateRoom' | 'invalidCsv';
export type CheckedRoom = {
  row: number;
  name: string;
  capacity: string;
  type: string;
  location: string;
  issues: CsvIssue[];
  value?: RoomInput & { id?: string };
};

export const roomCsvColumns = ['id', 'name', 'type', 'capacity', 'location', 'active', 'availableHours'];

type RoomFields = Record<string, string | undefined>;

// One set of room rules for both file formats. `fields` holds each value as text.
function checkRoom(fields: RoomFields, row: number, ids: Set<string>, shapeIsValid: boolean): CheckedRoom {
  const read = (key: string) => (fields[key] ?? '').trim();
  const id = read('id'), name = read('name'), capacity = read('capacity');
  const type = read('type'), location = read('location'), active = read('active');
  const issues: CsvIssue[] = [];
  if (!shapeIsValid || !['true', 'false'].includes(active)) issues.push('invalidCsv');
  if (!name || !location || !capacity || !type) issues.push('required');
  if (!/^\d+$/.test(capacity) || Number(capacity) < 1 || Number(capacity) > 1000) issues.push('invalidCapacity');
  if (type !== 'study' && type !== 'meeting') issues.push('invalidType');
  if (id && ids.has(id)) issues.push('duplicateRoom');
  if (id) ids.add(id);
  let availableHours: number[] | undefined;
  if (fields.availableHours !== undefined) {
    try {
      const value: unknown = JSON.parse(read('availableHours'));
      if (!Array.isArray(value) || value.some((hour) => !Number.isInteger(hour) || hour < 0 || hour > 23) ||
        new Set(value).size !== value.length) issues.push('invalidCsv');
      else availableHours = value;
    } catch { issues.push('invalidCsv'); }
  }
  const result: CheckedRoom = { row, name, capacity, type, location, issues: [...new Set(issues)] };
  if (!issues.length) result.value = {
    ...(id ? { id } : {}), name, location, capacity: Number(capacity),
    type: type as RoomInput['type'], active: active === 'true',
    ...(availableHours !== undefined ? { availableHours } : {}),
  };
  return result;
}

export function validateRoomsCsv(input: string): CheckedRoom[] {
  const [header, ...rows] = parseCsv(input);
  // Without an id the server creates a new room.
  const required = roomCsvColumns.filter((column) => column !== 'availableHours' && column !== 'id');
  if (!header || new Set(header).size !== header.length || !required.every((column) => header.includes(column)) ||
    header.some((column) => !roomCsvColumns.includes(column))) throw new Error('invalidCsv');
  if (!rows.length) throw new Error('invalidCsv');
  if (rows.length > 500) throw new Error('csvLimit');
  const ids = new Set<string>();
  return rows.map((cells, index) => {
    const fields = Object.fromEntries(header.map((column, position) => [column, cells[position] ?? '']));
    return checkRoom(fields, index + 2, ids, cells.length === header.length);
  });
}

// The type each JSON value must have before it is read as text.
const jsonTypes: Record<string, (value: unknown) => boolean> = {
  id: (value) => typeof value === 'string',
  name: (value) => typeof value === 'string',
  type: (value) => typeof value === 'string',
  location: (value) => typeof value === 'string',
  capacity: (value) => typeof value === 'number',
  active: (value) => typeof value === 'boolean',
  availableHours: Array.isArray,
};

export function validateRoomsJson(input: string): CheckedRoom[] {
  let data: unknown;
  try {
    data = JSON.parse(input.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('invalidCsv');
  }
  // Same shapes as the server: a list of rooms, or { "rooms": [...] }.
  const rooms: unknown = Array.isArray(data) ? data : (data as { rooms?: unknown } | null)?.rooms;
  if (!Array.isArray(rooms) || !rooms.length) throw new Error('invalidCsv');
  if (rooms.length > 500) throw new Error('csvLimit');
  const ids = new Set<string>();
  return rooms.map((room: unknown, index) => {
    const entries = room && typeof room === 'object' ? Object.entries(room) : [];
    let shapeIsValid = entries.length > 0;
    const fields: RoomFields = {};
    for (const [key, value] of entries) {
      if (Object.hasOwn(jsonTypes, key) && jsonTypes[key](value)) {
        fields[key] = key === 'availableHours' ? JSON.stringify(value) : String(value);
      } else {
        shapeIsValid = false;
      }
    }
    return checkRoom(fields, index + 1, ids, shapeIsValid);
  });
}
