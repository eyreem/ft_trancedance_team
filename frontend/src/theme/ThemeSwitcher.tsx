import { useEffect, useRef, useState } from 'react';
import type { Language } from '../language/languages';
import { applyTheme, savedTheme, themes, type Theme } from './theme';

const labels: Record<Language, string> = {
  en: 'Change theme',
  fr: 'Changer de thème',
  ar: 'تغيير المظهر',
};

const names: Record<Language, Record<Theme, string>> = {
  en: { blue: 'Blue', brown: 'Brown', green: 'Green', coral: 'Coral', dark: 'Dark' },
  fr: { blue: 'Bleu', brown: 'Marron', green: 'Vert', coral: 'Corail', dark: 'Sombre' },
  ar: { blue: 'أزرق', brown: 'بني', green: 'أخضر', coral: 'مرجاني', dark: 'داكن' },
};

export default function ThemeSwitcher({ language }: { language: Language }) {
  const [theme, setTheme] = useState(savedTheme);
  const boxRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function closeOnClickOutside(event: PointerEvent) {
      if (!boxRef.current?.contains(event.target as Node)) boxRef.current?.removeAttribute('open');
    }
    document.addEventListener('pointerdown', closeOnClickOutside);
    return () => document.removeEventListener('pointerdown', closeOnClickOutside);
  }, []);

  function changeTheme(next: Theme) {
    applyTheme(next);
    setTheme(next);
  }

  return (
    <details ref={boxRef} className="theme-switcher">
      <summary title={labels[language]} aria-label={labels[language]}>
        <i className="bi bi-palette" aria-hidden="true" />
      </summary>
      <div className="theme-options position-absolute start-50 translate-middle-x border rounded-4" role="group" aria-label={labels[language]}>
        {themes.map((value) => (
          <button
            key={value}
            type="button"
            className={`theme-option theme-option-${value}`}
            title={names[language][value]}
            aria-label={names[language][value]}
            aria-pressed={theme === value}
            onClick={(event) => {
              changeTheme(value);
              event.currentTarget.closest('details')?.removeAttribute('open');
            }}
          />
        ))}
      </div>
    </details>
  );
}
