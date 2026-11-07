import { useEffect, useState } from 'react';
import type { AdminRoom, RoomInput } from './adminData';
import type { OverviewLanguage as AdminLanguage } from '../../i18n/overview';
import { overviewLocales } from '../../i18n/overview';

export const campusTimezone = 'Africa/Casablanca';

export function useNow() {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  return now;
}

export function formatDate(value: string, language: AdminLanguage) {
  const date = new Date(value.length === 10 ? `${value}T12:00:00Z` : value);
  if (!Number.isFinite(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat(overviewLocales[language], {
    timeZone: campusTimezone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(value.length > 10 ? { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' as const } : {}),
  }).format(date);
}

export function dateKey(value: string) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: campusTimezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value));
  const part = (type: string) => parts.find((item) => item.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function withinDates(value: string, start: string, end: string) {
  const date = dateKey(value);
  return (!start || date >= start) && (!end || date <= end);
}

type Cell = string | number | boolean;
function csvCell(value: Cell) {
  let text = String(value);
  if (typeof value === 'string' && /^[\s]*[=+@\-\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replaceAll('"', '""')}"`;
}

export function toCsv(headers: string[], rows: Cell[][]) {
  return [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
}

export function downloadFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCsv(name: string, headers: string[], rows: Cell[][]) {
  downloadFile(name, '\uFEFF' + toCsv(headers, rows), 'text/csv;charset=utf-8');
}

export function downloadJson(name: string, data: unknown) {
  downloadFile(name, JSON.stringify(data, null, 2), 'application/json');
}

export function parseCsv(input: string): string[][] {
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
        if (char === '\r' && text[index + 1] === '\n') {
          index++;
        }
        if (row.some((value) => value.trim())) {
          rows.push(row);
        }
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
  if (row.some((value) => value.trim())) {
    rows.push(row);
  }
  return rows;
}

export type CsvIssue =
  | 'required'
  | 'invalidCapacity'
  | 'invalidType'
  | 'duplicateRoom'
  | 'invalidCsv';
export type CheckedRoom = {
  row: number;
  name: string;
  capacity: string;
  type: string;
  location: string;
  issues: CsvIssue[];
  value?: RoomInput;
};

export function validateRoomsCsv(input: string, existing: AdminRoom[]): CheckedRoom[] {
  const [header, ...rows] = parseCsv(input);
  const columns = ['name', 'capacity', 'type', 'location'];
  if (!header || header.length !== 4 || !columns.every((column) => header.includes(column))) {
    throw new Error('invalidCsv');
  }
  if (rows.length === 0) {
    throw new Error('invalidCsv');
  }
  if (rows.length > 500) {
    throw new Error('csvLimit');
  }
  const names = new Set(existing.map((room) => room.name.trim().toLowerCase()));
  return rows.map((cells, index) => {
    const read = (key: string) => (cells[header.indexOf(key)] ?? '').trim();
    const name = read('name');
    const capacity = read('capacity');
    const type = read('type');
    const location = read('location');
    const issues: CsvIssue[] = [];
    if (cells.length !== header.length) {
      issues.push('invalidCsv');
    }
    if (!name || !location || !capacity || !type) {
      issues.push('required');
    }
    if (
      !/^\d+$/.test(capacity) ||
      !Number.isSafeInteger(Number(capacity)) ||
      Number(capacity) < 1
    ) {
      issues.push('invalidCapacity');
    }
    if (type !== 'study' && type !== 'meeting') {
      issues.push('invalidType');
    }
    if (names.has(name.toLowerCase())) {
      issues.push('duplicateRoom');
    }
    names.add(name.toLowerCase());
    const result: CheckedRoom = {
      row: index + 2,
      name,
      capacity,
      type,
      location,
      issues,
    };
    if (!issues.length) {
      result.value = {
        name,
        location,
        capacity: Number(capacity),
        type: type as RoomInput['type'],
        active: true,
        equipment: [],
        description: '',
      };
    }
    return result;
  });
}

function savedLanguage(): AdminLanguage {
  try {
    const value = localStorage.getItem('bookit-language');
    if (value === 'en' || value === 'fr' || value === 'ar') {
      return value;
    }
  } catch {}
  return 'en';
}

export function useAdminLanguage(
  providedLanguage?: AdminLanguage,
  onChange?: (language: AdminLanguage) => void,
) {
  const [localLanguage, setLocalLanguage] = useState(savedLanguage);
  const language = providedLanguage ?? localLanguage;
  const setLanguage = providedLanguage === undefined ? setLocalLanguage : onChange;

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('bookit-language', language);
    } catch {}
  }, [language]);

  return { language, setLanguage };
}
