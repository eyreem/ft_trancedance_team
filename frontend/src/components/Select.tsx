import type { ComponentPropsWithoutRef, ReactNode } from 'react';

type SelectProps = ComponentPropsWithoutRef<'select'> & {
  id: string;
  label: string;
  children: ReactNode;
  error?: string;
};

export default function Select(properties: SelectProps) {
  const {
    id,
    label,
    children,
    name = id,
    error,
    className = '',
    'aria-describedby': describedBy,
    ...props
  } = properties;

  const description = [describedBy, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div>
      <label htmlFor={id} className="form-label">
        {label}
      </label>
      <select
        {...props}
        id={id}
        name={name}
        className={`form-select ${error ? 'is-invalid' : ''} ${className}`}
        aria-invalid={error ? true : props['aria-invalid']}
        aria-describedby={description}
      >
        {children}
      </select>
      {error && (
        <div id={`${id}-error`} className="invalid-feedback" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
