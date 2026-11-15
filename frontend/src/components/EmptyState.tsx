import type { ReactNode } from 'react';

type EmptyStateProps = {
  title: string;
  description?: string;
  action?: ReactNode;
};

export default function EmptyState(properties: EmptyStateProps) {
  const { title, description, action } = properties;

  return (
    <div className="text-center py-5 px-3">
      <h3>{title}</h3>
      {description && <p className="text-secondary">{description}</p>}
      {action}
    </div>
  );
}
