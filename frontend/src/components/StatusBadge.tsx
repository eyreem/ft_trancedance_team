import type { ReactNode } from 'react';

export const statusTone = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  suspended: 'danger',
  confirmed: 'success',
  cancelled: 'secondary',
  completed: 'secondary',
} as const;

type StatusBadgeProps = {
  tone: 'success' | 'secondary' | 'warning' | 'danger';
  children: ReactNode;
};

export default function StatusBadge({ tone, children }: StatusBadgeProps) {
  return <span className={`badge bookit-status rounded-pill d-inline-flex align-items-center gap-2 bg-${tone}-subtle text-${tone}-emphasis`}>{children}</span>;
}
