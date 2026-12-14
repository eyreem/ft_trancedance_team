import { useState, type ChangeEvent } from 'react';
import { Input } from '../../../components/index';

type FileInputProps = {
  id: string;
  label: string;
  accept: string;
  maxSizeMB: number;
  helpText: string;
  errorMessages: { type: string; size: string };
  disabled?: boolean;
  onFileChange: (file: File | undefined) => void;
};

export default function FileInput(properties: FileInputProps) {
  const { id, label, accept, maxSizeMB, helpText, errorMessages, disabled = false, onFileChange } = properties;
  const [error, setError] = useState('');

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setError('');
    if (file) {
      const supported = accept.split(',').some((extension) => file.name.toLowerCase().endsWith(extension));
      const tooLarge = file.size > maxSizeMB * 1024 * 1024;
      if (tooLarge || !supported) {
        setError(`${file.name}: ${tooLarge ? errorMessages.size : errorMessages.type}`);
        event.currentTarget.value = '';
        onFileChange(undefined);
        return;
      }
    }
    onFileChange(file);
  }

  return (
    <Input
      id={id}
      label={label}
      type="file"
      accept={accept}
      disabled={disabled}
      hint={helpText}
      error={error}
      onChange={handleChange}
    />
  );
}
