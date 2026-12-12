import type { ReactNode } from 'react';

type AlertProps = {
  children: ReactNode;
  variant?: 'info' | 'success' | 'warning' | 'danger';
  role?: 'alert' | 'status';
};

export default function Alert(properties: AlertProps)
{
  const { children, variant = 'info', role } = properties;

  return (
    <div role={role} className={`alert alert-${variant} d-flex align-items-start gap-3 mb-0 border-0`}>
      <div className="alert-content">{children}</div>
    </div>
  );
}
