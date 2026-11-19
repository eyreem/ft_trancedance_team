import type { ComponentPropsWithoutRef, ReactNode } from 'react';

type CheckboxProps = ComponentPropsWithoutRef<'input'> & {
  id: string;
  label: ReactNode;
};

export default function Checkbox(properties: CheckboxProps) {
  const { id, label, ...props } = properties;

  return (
    <div className="form-check">
      <input
        {...props}
        id={id}
        name={id}
        type="checkbox"
        className="form-check-input"
      />
      <label htmlFor={id} className="form-check-label">
        {label}
      </label>
    </div>
  );
}
