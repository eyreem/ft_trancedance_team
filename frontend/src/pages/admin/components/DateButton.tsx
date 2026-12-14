import { useRef } from 'react';
import { adminLayoutText } from '../../../language/translations/admin/adminLayout';
import type { Language } from '../../../language/languages';
import { formatDate } from '../adminHelpers';

type DateButtonProps = {
  id: string;
  label: string;
  language: Language;
  value: string;
  min?: string;
  error?: string;
  onChange: (value: string) => void;
};

export default function DateButton({ id, label, language, value, min, error, onChange }: DateButtonProps) {
  const text = adminLayoutText[language];
  const picker = useRef<HTMLInputElement>(null);

  return (
    <div>
      <label id={`${id}-label`} htmlFor={id} className="form-label">{label}</label>
      <div className="d-flex align-items-center gap-1 position-relative">
        <button
          type="button"
          id={id}
          className={`form-control d-flex justify-content-between align-items-center gap-2 text-start ${error ? 'border-danger' : ''}`}
          aria-labelledby={`${id}-label ${id}`}
          aria-describedby={error ? `${id}-error` : undefined}
          onClick={() => picker.current?.showPicker()}
        >
          <span>{value ? formatDate(value, language) : text.chooseDate}</span>
          <i className="bi bi-calendar3" aria-hidden="true" />
        </button>
        {value && (
          <button
            type="button"
            className="bookit-icon-button"
            aria-label={`${text.clearDate}: ${label}`}
            title={text.clearDate}
            onClick={() => {
              onChange('');
              document.getElementById(id)?.focus();
            }}
          >
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        )}
        <input
          ref={picker}
          id={`${id}-picker`}
          type="date"
          className="position-absolute bottom-0 start-0 w-100 opacity-0 pe-none p-0 border-0"
          style={{ height: 1 }}
          tabIndex={-1}
          aria-hidden="true"
          value={value}
          min={min || '1000-01-01'}
          max="9998-12-31"
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
      {error && <div id={`${id}-error`} className="invalid-feedback d-block" role="alert">{error}</div>}
    </div>
  );
}
