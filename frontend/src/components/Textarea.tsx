import type { ComponentPropsWithoutRef } from 'react';

type TextareaProps = ComponentPropsWithoutRef<'textarea'> & {
  id: string;
  label: string;
  error?: string;
};

export default function Textarea(properties: TextareaProps) {
  const {
    id,
    label,
    name = id,
    rows = 3,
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
      <textarea
        {...props}
        id={id}
        name={name}
        rows={rows}
        className={`form-control ${error ? 'is-invalid' : ''} ${className}`}
        aria-invalid={error ? true : props['aria-invalid']}
        aria-describedby={description}
      />
      {error && (
        <div id={`${id}-error`} className="invalid-feedback" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
