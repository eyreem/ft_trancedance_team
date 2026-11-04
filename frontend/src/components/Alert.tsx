import type { ReactNode } from 'react';

type AlertProps = {
  children: ReactNode;
  variant?: 'info' | 'success' | 'warning' | 'danger';
};

const variantClasses = {
  info: 'alert-info',
  success: 'alert-success',
  warning: 'alert-warning',
  danger: 'alert-danger',
};

export default function Alert(properties: AlertProps) {
  const { children, variant = 'info' } = properties;

  return (
    <div
      className={`alert ${variantClasses[variant]}`}
      role={variant === 'danger' ? 'alert' : 'status'}
    >
      {children}
    </div>
  );
}
