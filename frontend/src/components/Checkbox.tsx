import type { ComponentPropsWithoutRef, ReactNode } from 'react';

type CheckboxProps = Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'children'> & {
  id: string;
  label: ReactNode;
};

export default function Checkbox({
  id,
  label,
  name = id,
  className = '',
  ...props
}: CheckboxProps) {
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
