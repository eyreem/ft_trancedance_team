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

export default function FileUpload(properties: FileUploadProps)
{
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
  let messages = errorMessages;
  if (!messages) {
    messages = {
      type: 'Choose a supported file type.',
      size: `Choose a file up to ${maxSizeMB} MB.`,
    };
  }
  const extensions = accept
    .split(',')
    .map((rule) => rule.trim().toLowerCase())
    .filter(Boolean);

  function supports(file: File)
  {
    const name = file.name.toLowerCase();
    return extensions.length === 0 || extensions.some((extension) => name.endsWith(extension));
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>)
  {
    let files: File[] = [];
    if (event.target.files) files = Array.from(event.target.files);

    for (const file of files) {
      const tooLarge = file.size > maxSizeMB * 1024 * 1024;
      if (tooLarge || !supports(file)) {
        const fileError: FileError = { name: file.name, reason: 'type' };
        if (tooLarge) fileError.reason = 'size';
        setError(fileError);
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
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-hint${error ? ` ${id}-error` : ''}`}
        className={`form-control ${error ? 'is-invalid' : ''}`}
        onChange={handleChange}
      />
      <div id={`${id}-hint`} className="form-text">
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
