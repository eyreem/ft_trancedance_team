import type { ReactNode } from 'react';

type EmptyProps = {
  icon: string;
  title: string;
  description?: string;
  action?: ReactNode;
};

export default function Empty({ icon, title, description, action }: EmptyProps) {
  return (
    <div className="admin-empty">
      <span className="admin-tile"><i className={`bi bi-${icon}`} aria-hidden="true" /></span>
      <p className="admin-empty-title">{title}</p>
      {description && <p className="admin-empty-text">{description}</p>}
      {action}
    </div>
  );
}
