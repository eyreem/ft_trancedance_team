import type { TableColumn } from '../components';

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
