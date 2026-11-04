import { useState, type ChangeEvent } from 'react';

type FileUploadProps = {
  id: string;
  label: string;
  onFilesChange: (files: File[]) => void;
  accept?: string;
  maxSizeMB?: number;
  multiple?: boolean;
  disabled?: boolean;
  helpText?: string;
  errorMessages?: { type: string; size: string };
};

type FileError = { name: string; reason: 'type' | 'size' };

export default function FileUpload(properties: FileUploadProps) {
  const {
    id,
    label,
    onFilesChange,
    accept = '.png,.jpg,.jpeg,.pdf',
    maxSizeMB = 5,
    multiple = false,
    disabled = false,
    helpText,
    errorMessages,
  } = properties;

  const [error, setError] = useState<FileError | null>(null);
  const messages = errorMessages ?? {
    type: 'Choose a supported file type.',
    size: `Choose a file up to ${maxSizeMB} MB.`,
  };
  const rules = accept
    .split(',')
    .map((rule) => rule.trim().toLowerCase())
    .filter(Boolean);

  function supports(file: File) {
    return (
      rules.length === 0 ||
      rules.some((rule) => {
        if (rule.startsWith('.')) {
          return file.name.toLowerCase().endsWith(rule);
        }
        if (rule.endsWith('/*')) {
          return file.type.toLowerCase().startsWith(rule.slice(0, -1));
        }
        return file.type.toLowerCase() === rule;
      })
    );
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);

    for (const file of files) {
      let reason: FileError['reason'] | null = null;
      if (file.size > maxSizeMB * 1024 * 1024) {
        reason = 'size';
      } else if (!supports(file)) {
        reason = 'type';
      }

      if (reason) {
        setError({ name: file.name, reason });
        event.currentTarget.value = '';
        onFilesChange([]);
        return;
      }
    }

    setError(null);
    onFilesChange(files);
  }

  return (
    <div className="file-upload">
      <label htmlFor={id} className="form-label">
        {label}
      </label>
      <input
        id={id}
        name={id}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        className={`form-control ${error ? 'is-invalid' : ''}`}
        aria-invalid={Boolean(error)}
        aria-describedby={`${id}-help${error ? ` ${id}-error` : ''}`}
        onChange={handleChange}
      />
      <div id={`${id}-help`} className="form-text">
        {helpText ?? `${accept || 'Any file type'} · Maximum ${maxSizeMB} MB per file.`}
      </div>
      {error && (
        <div id={`${id}-error`} className="invalid-feedback" role="alert">
          {error.name}: {messages[error.reason]}
        </div>
      )}
    </div>
  );
}
