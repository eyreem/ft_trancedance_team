import type { ComponentPropsWithoutRef } from 'react';

type InputProps = ComponentPropsWithoutRef<'input'> & {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  /** Marks the field invalid without an inline message, e.g. when a form-level alert explains why. */
  invalid?: boolean;
};

export default function Input(properties: InputProps)
{
  const { id, label, type = 'text', error, hint, invalid = false, 'aria-describedby': describedBy, ...props } = properties;
  const isInvalid = Boolean(error) || invalid;
  const description = [hint && `${id}-hint`, describedBy, error && `${id}-error`].filter(Boolean).join(' ');
  let inputClass = 'form-control';

  if (isInvalid) inputClass += ' is-invalid';

  return (
    <div>
      <label htmlFor={id} className="form-label">
        {label}
      </label>

      <input
        {...props}
        id={id}
        name={id}
        type={type}
        aria-invalid={isInvalid ? true : undefined}
        aria-describedby={description || undefined}
        className={inputClass}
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
