import { useEffect, useState } from 'react';
import type { RoomInput } from '../../api/admin/rooms';
import { locales, type Language } from '../../i18n/languages';

import { campusTimezone } from '../../campusTime';
export { campusDate as dateKey, campusTimezone, campusMidnight } from '../../campusTime';

/** The message of a failed request, or the fallback text when the error has no message. */
export function errorMessage(error: unknown, fallback: string)
{
  return error instanceof Error ? error.message : fallback;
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

/** The CSV columns of a room, used by the export, the template and the import check. */
export const roomCsvColumns = ['id', 'name', 'type', 'capacity', 'location', 'active', 'equipment', 'availableHours'];

export function validateRoomsCsv(input: string): CheckedRoom[] {
  const [header, ...rows] = parseCsv(input);
  const required = roomCsvColumns.filter((column) => column !== 'availableHours');
  if (!header || new Set(header).size !== header.length || !required.every((column) => header.includes(column)) ||
    header.some((column) => !roomCsvColumns.includes(column))) throw new Error('invalidCsv');
  if (!rows.length) throw new Error('invalidCsv');
  if (rows.length > 500) throw new Error('csvLimit');
  const ids = new Set<string>();
  return rows.map((cells, index) => {
    const read = (key: string) => (cells[header.indexOf(key)] ?? '').trim();
    const id = read('id'), name = read('name'), capacity = read('capacity');
    const type = read('type'), location = read('location'), active = read('active');
    const issues: CsvIssue[] = [];
    if (cells.length !== header.length || !['true', 'false'].includes(active)) issues.push('invalidCsv');
    if (!name || !location || !capacity || !type) issues.push('required');
    if (!/^\d+$/.test(capacity) || Number(capacity) < 1 || Number(capacity) > 1000) issues.push('invalidCapacity');
    if (type !== 'study' && type !== 'meeting') issues.push('invalidType');
    if (id && ids.has(id)) issues.push('duplicateRoom');
    if (id) ids.add(id);
    let equipment: string[] = [];
    try {
      const value: unknown = JSON.parse(read('equipment'));
      if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) issues.push('invalidCsv');
      else equipment = value;
    } catch { issues.push('invalidCsv'); }
    let availableHours: number[] | undefined;
    if (header.includes('availableHours')) {
      try {
        const value: unknown = JSON.parse(read('availableHours'));
        if (!Array.isArray(value) || value.some((hour) => !Number.isInteger(hour) || hour < 0 || hour > 23) ||
          new Set(value).size !== value.length) issues.push('invalidCsv');
        else availableHours = value;
      } catch { issues.push('invalidCsv'); }
    }
    const result: CheckedRoom = { row: index + 2, name, capacity, type, location, issues: [...new Set(issues)] };
    if (!issues.length) result.value = {
      ...(id ? { id } : {}), name, location, capacity: Number(capacity),
      type: type as RoomInput['type'], active: active === 'true', equipment,
      ...(availableHours !== undefined ? { availableHours } : {}),
    };
    return result;
  });
}
