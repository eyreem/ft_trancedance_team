import type { ReactNode } from 'react';

type EmptyStateProps = {
  icon?: string;
  title: string;
  description?: string;
  action?: ReactNode;
};

export default function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="bookit-empty d-flex flex-column align-items-center gap-1 py-5 px-4 text-center">
      {icon && <span className="bookit-tile"><i className={`bi bi-${icon}`} aria-hidden="true" /></span>}
      <h3 className="bookit-empty-title">{title}</h3>
      {description && <p className="bookit-empty-text">{description}</p>}
      {action}
    </div>
  );
}
