import { useState } from 'react';
import type { Language } from '../i18n/languages';
import { themeText } from '../i18n/theme';

export default function ThemeToggle({ language }: { language: Language }) {
  const [dark, setDark] = useState(document.documentElement.dataset.bsTheme === 'dark');
  const label = dark ? themeText[language].light : themeText[language].dark;

  function changeTheme() {
    const theme = dark ? 'light' : 'dark';
    document.documentElement.dataset.bsTheme = theme;
    localStorage.setItem('bookit-theme', theme);
    setDark(theme === 'dark');
  }

  return (
    <button
      type="button"
      className="btn btn-outline-secondary icon-button theme-toggle"
      title={label}
      aria-label={label}
      onClick={changeTheme}
    >
      <i className={dark ? 'bi bi-sun' : 'bi bi-moon'} aria-hidden="true" />
    </button>
  );
}
