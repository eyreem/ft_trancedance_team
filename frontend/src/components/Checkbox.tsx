import type { ComponentPropsWithoutRef, ReactNode } from 'react';

type CheckboxProps = Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'children'> & {
  id: string;
  label: ReactNode;
};

export default function Checkbox(properties: CheckboxProps) {
  const { id, label, name = id, className = '', ...props } = properties;

  return (
    <div className="form-check">
      <input
        {...props}
        id={id}
        name={name}
        type="checkbox"
        className={`form-check-input ${className}`}
      />
      <label htmlFor={id} className="form-check-label">
        {label}
      </label>
    </div>
  );
}
