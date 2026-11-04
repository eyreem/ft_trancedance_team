import type { ComponentPropsWithoutRef, ReactNode } from 'react';

type ButtonProps = ComponentPropsWithoutRef<'button'> & {
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'soft' | 'danger' | 'link';
  loading?: boolean;
};

const variantClasses = {
  primary: 'btn-primary',
  secondary: 'btn-outline-secondary',
  soft: 'btn-soft',
  danger: 'btn-danger',
  link: 'btn-link',
};

export default function Button(properties: ButtonProps) {
  const {
    children,
    variant = 'primary',
    type = 'button',
    className = '',
    disabled,
    loading = false,
    ...props
  } = properties;

  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`btn ${variantClasses[variant]} ${className}`}
    >
      {loading && <span className="spinner-border spinner-border-sm" aria-hidden="true" />}
      {children}
    </button>
  );
}
