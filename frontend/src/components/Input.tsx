import type { ComponentPropsWithoutRef } from 'react';

type InputProps = ComponentPropsWithoutRef<'input'> & {
  id: string;
  label: string;
  error?: string;
  hint?: string;
};

export default function Input(properties: InputProps) {
  const {
    id,
    label,
    type = 'text',
    name = id,
    error,
    hint,
    className = '',
    'aria-describedby': describedBy,
    ...props
  } = properties;

  const description =
    [describedBy, hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') ||
    undefined;

  return (
    <div>
      <label htmlFor={id} className="form-label">
        {label}
      </label>
      <input
        {...props}
        id={id}
        name={name}
        type={type}
        className={`form-control ${error ? 'is-invalid' : ''} ${className}`}
        aria-invalid={error ? true : props['aria-invalid']}
        aria-describedby={description}
      />
      {hint && (
        <div id={`${id}-hint`} className="form-text">
          {hint}
        </div>
      )}
      {error && (
        <div id={`${id}-error`} className="invalid-feedback" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
