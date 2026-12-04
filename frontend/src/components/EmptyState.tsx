import type { ReactNode } from 'react';

type EmptyStateProps = {
  icon?: string;
  title: string;
  description?: string;
  action?: ReactNode;
};

export default function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="bookit-empty">
      {icon && <span className="bookit-tile"><i className={`bi bi-${icon}`} aria-hidden="true" /></span>}
      <h3 className="bookit-empty-title">{title}</h3>
      {description && <p className="bookit-empty-text">{description}</p>}
      {action}
    </div>
  );
}
