import type { ReactNode } from 'react';

type PanelProps = {
  title?: ReactNode;
  action?: ReactNode;
  /** Removes the inner padding so a table can reach the edges. */
  flush?: boolean;
  className?: string;
  children: ReactNode;
};

export default function Panel({ title, action, flush = false, className = '', children }: PanelProps) {
  return (
    <section className={`admin-panel ${flush ? 'is-flush' : ''} ${className}`}>
      {(title || action) && (
        <div className="admin-panel-head">
          {title && <h2>{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
