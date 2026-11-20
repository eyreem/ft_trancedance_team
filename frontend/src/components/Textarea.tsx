import type { ChangeEvent } from 'react';

type TextareaProps = {
  id: string;
  label: string;
  value?: string;
  onChange?: (event: ChangeEvent<HTMLTextAreaElement>) => void;
  required?: boolean;
};

export default function Textarea(properties: TextareaProps)
{
  const { id, label, ...props } = properties;

  return (
    <div>
      <label htmlFor={id} className="form-label">
        {label}
      </label>
      <textarea {...props} id={id} name={id} rows={3} className="form-control" />
    </div>
  );
}
