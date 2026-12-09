import type { ReactNode } from 'react';

type CardProps = {
  children?: ReactNode;
  className?: string;
  title?: ReactNode;
  action?: ReactNode;
  flush?: boolean;
};

export default function Card({ children, className = '', title, action, flush = false }: CardProps)
{
  return (
    <div className={`card ${flush ? 'is-flush' : ''} ${className}`}>
      <div className={flush ? 'card-body p-0' : 'card-body'}>
        {(title || action) && (
          <div className="bookit-card-header">
            {title && <h2>{title}</h2>}
            {action}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
