import type { ComponentPropsWithoutRef } from 'react';

type InputProps = ComponentPropsWithoutRef<'input'> & {
  id: string;
  label: string;
  error?: string;
  hint?: string;
};

export default function Input(properties: InputProps)
{
  const { id, label, type = 'text', error, hint, ...props } = properties;
  let description = '';
  let inputClass = 'form-control';

  if (hint) description = `${id}-hint`;

  if (error) {
    if (description) description += ' ';
    description += `${id}-error`;
    inputClass += ' is-invalid';
  }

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
        aria-invalid={error ? true : undefined}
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
