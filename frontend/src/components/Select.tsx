import type { ChangeEvent, ReactNode } from 'react';

type SelectProps = {
  id: string;
  label: string;
  children: ReactNode;
  value?: string;
  disabled?: boolean;
  onChange?: (event: ChangeEvent<HTMLSelectElement>) => void;
};

export default function Select(properties: SelectProps) {
  const { id, label, children, ...props } = properties;

  return (
    <div>
      <label htmlFor={id} className="form-label">
        {label}
      </label>
      <select {...props} id={id} name={id} className="form-select">
        {children}
      </select>
    </div>
  );
}
