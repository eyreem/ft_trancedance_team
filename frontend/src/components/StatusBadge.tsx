import type { ReactNode } from 'react';

export type StatusVariant =
  | 'Approved'
  | 'Pending'
  | 'Suspended'
  | 'Confirmed'
  | 'Cancelled'
  | 'Active'
  | 'Disabled'
  | 'Completed'
  | 'Rejected';

type StatusBadgeProps = { children: ReactNode; variant: StatusVariant };
const statusClasses = {
  Approved: 'text-bg-success',
  Pending: 'text-bg-warning',
  Suspended: 'text-bg-danger',
  Confirmed: 'text-bg-success',
  Cancelled: 'text-bg-secondary',
  Active: 'text-bg-success',
  Disabled: 'text-bg-secondary',
  Completed: 'text-bg-success',
  Rejected: 'text-bg-danger',
};

export default function StatusBadge(properties: StatusBadgeProps) {
  const { children, variant } = properties;

  return <span className={`badge ${statusClasses[variant]}`}>{children}</span>;
}
