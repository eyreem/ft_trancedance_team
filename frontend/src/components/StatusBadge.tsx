import type { ReactNode } from 'react';

/** The colour of every status shown in the admin pages, in one place. */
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
  return <span className={`badge bookit-status text-bg-${tone}`}>{children}</span>;
}
