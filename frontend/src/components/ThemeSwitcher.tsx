import { useState } from 'react';
import type { Language } from '../i18n/languages';
import { applyTheme, savedTheme, themes, type Theme } from '../theme';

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

/* A round button with an invisible select on top: clicking it opens the list of themes. */
export default function ThemeSwitcher({ language }: { language: Language }) {
  const [theme, setTheme] = useState(savedTheme);

  function changeTheme(next: Theme) {
    applyTheme(next);
    setTheme(next);
  }

  return (
    <div className="theme-switcher" title={labels[language]}>
      <i className="bi bi-palette" aria-hidden="true" />
      <select
        value={theme}
        aria-label={labels[language]}
        onChange={(event) => changeTheme(event.target.value as Theme)}
      >
        {themes.map((value) => (
          <option key={value} value={value}>{names[language][value]}</option>
        ))}
      </select>
    </div>
  );
}
