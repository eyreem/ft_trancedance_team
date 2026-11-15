import { useEffect, useState } from 'react';
import type { OverviewLanguage as Language } from './overview';

function savedLanguage(): Language {
  try {
    const value = localStorage.getItem('bookit-language');
    if (value === 'en' || value === 'fr' || value === 'ar') {
      return value;
    }
  } catch {}
  return 'en';
}

export function useLanguage(
  providedLanguage?: Language,
  onChange?: (language: Language) => void,
) {
  const [localLanguage, setLocalLanguage] = useState(savedLanguage);
  const language = providedLanguage ?? localLanguage;
  const setLanguage = providedLanguage === undefined ? setLocalLanguage : onChange;

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('bookit-language', language);
    } catch {}
  }, [language]);

  return { language, setLanguage };
}
