import type { BarChartItem, IconName, TableColumn } from '../components';

export type PreviewUser = {
  id: string;
  name: string;
  role: 'student' | 'admin';
  status: 'Approved' | 'Pending';
  notes: string;
};

export const previewUsers: PreviewUser[] = [
  { id: 'user-1', name: 'Meryem', role: 'admin', status: 'Approved', notes: '' },
  { id: 'user-2', name: 'Adam', role: 'student', status: 'Pending', notes: '' },
  { id: 'user-3', name: 'Sara', role: 'student', status: 'Approved', notes: '' },
];

export const previewColumns: TableColumn<PreviewUser>[] = [
  { key: 'name', header: 'Name', render: (user) => user.name },
  { key: 'role', header: 'Role', render: (user) => user.role },
  { key: 'status', header: 'Status', render: (user) => user.status },
];

export const previewBookings: BarChartItem[] = [
  { label: 'Mon', value: 8 },
  { label: 'Tue', value: 12 },
  { label: 'Wed', value: 6 },
  { label: 'Thu', value: 15 },
  { label: 'Fri', value: 10 },
  { label: 'Sat', value: 4 },
  { label: 'Sun', value: 7 },
];

export const previewIcons: IconName[] = [
  'overview',
  'applications',
  'rooms',
  'reservations',
  'people',
  'reports',
  'imports',
  'key',
  'bell',
  'menu',
  'arrow',
  'download',
  'file',
  'check',
  'plus',
  'search',
];
