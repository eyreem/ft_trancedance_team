import { useState, type ChangeEvent } from 'react';

type DropzoneProps = {
  id: string;
  label: string;
  accept: string;
  maxSizeMB: number;
  helpText: string;
  errorMessages: { type: string; size: string };
  disabled?: boolean;
  onFileChange: (file: File | undefined) => void;
};

export default function Dropzone(properties: DropzoneProps) {
  const { id, label, accept, maxSizeMB, helpText, errorMessages, disabled = false, onFileChange } = properties;
  const [error, setError] = useState('');
  const [fileName, setFileName] = useState('');

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setError('');
    setFileName('');
    if (file) {
      const supported = accept.split(',').some((extension) => file.name.toLowerCase().endsWith(extension));
      const tooLarge = file.size > maxSizeMB * 1024 * 1024;
      if (tooLarge || !supported) {
        setError(`${file.name}: ${tooLarge ? errorMessages.size : errorMessages.type}`);
        event.currentTarget.value = '';
        onFileChange(undefined);
        return;
      }
      setFileName(file.name);
    }
    onFileChange(file);
  }

  let className = 'admin-drop';
  if (error) className += ' is-invalid';
  if (disabled) className += ' is-disabled';
  if (fileName) className += ' has-file';

  return (
    <div>
      <div className={className}>
        <input
          id={id}
          name={id}
          type="file"
          className="admin-drop-input"
          accept={accept}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-hint${error ? ` ${id}-error` : ''}`}
          onChange={handleChange}
        />
        <span className="bookit-tile">
          <i className={fileName ? 'bi bi-file-earmark-check' : 'bi bi-cloud-arrow-up'} aria-hidden="true" />
        </span>
        <div className="admin-drop-text">
          <label htmlFor={id}>{label}</label>
          {fileName && <p className="admin-drop-file"><bdi>{fileName}</bdi></p>}
          <p id={`${id}-hint`}>{helpText}</p>
        </div>
      </div>
      {error && (
        <p id={`${id}-error`} className="bookit-field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
