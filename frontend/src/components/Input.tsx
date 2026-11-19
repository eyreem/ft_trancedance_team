import type { ComponentPropsWithoutRef } from 'react';

type InputProps = ComponentPropsWithoutRef<'input'> & {
  id: string;
  label: string;
  error?: string;
  hint?: string;
};

export default function Input(properties: InputProps) {
  const { id, label, type = 'text', error, hint, ...props } = properties;
  const description = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');

  return (
    <div>
      <label htmlFor={id} className="form-label"> {label} </label>

      <input {...props} id={id} name={id} type={type} aria-invalid={error ? true : undefined} aria-describedby={description || undefined} className={`form-control ${error ? 'is-invalid' : ''}`} />
     
      {hint && <div id={`${id}-hint`} className="form-text">{hint}</div>}
     
      {error && <div id={`${id}-error`} className="invalid-feedback" role="alert">{error}</div>}
    
    </div>
  );
}
