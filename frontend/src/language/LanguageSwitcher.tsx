import { languageLabels, type Language } from './languages';

const languageOptions: { value: Language; code: string; name: string }[] = [
  { value: 'en', code: 'EN', name: 'English' },
  { value: 'fr', code: 'FR', name: 'Français' },
  { value: 'ar', code: 'AR', name: 'العربية' },
];

type LanguageSwitcherProps = {
  language: Language;
  onChange?: (language: Language) => void;
};

/* Segmented control on wide screens, globe pill backed by a native select on phones. */
export function LanguageSwitcher({ language, onChange }: LanguageSwitcherProps) {
  const label = languageLabels[language];
  const current = languageOptions.find((option) => option.value === language) ?? languageOptions[0];

  return (
    <>
      <div className="site-language" role="group" aria-label={label}>
        {languageOptions.map((option) => (
          <button
            key={option.value}
            type="button"
            className="site-language-option"
            lang={option.value}
            aria-pressed={language === option.value}
            disabled={!onChange}
            onClick={() => onChange?.(option.value)}
          >
            {option.code}
            <span className="visually-hidden"> {option.name}</span>
          </button>
        ))}
      </div>
      <div className="site-language-compact">
        <i className="bi bi-globe" aria-hidden="true" />
        <span aria-hidden="true">{current.code}</span>
        <select
          name="language"
          value={language}
          aria-label={label}
          disabled={!onChange}
          onChange={(event) => onChange?.(event.target.value as Language)}
        >
          {languageOptions.map((option) => (
            <option key={option.value} value={option.value} lang={option.value}>{option.name}</option>
          ))}
        </select>
      </div>
    </>
  );
}
