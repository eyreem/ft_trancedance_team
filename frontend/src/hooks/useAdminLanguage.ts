import { useEffect, useState } from 'react';
import type { AdminLanguage } from '../types/admin';

function savedLanguage(): AdminLanguage {
  try {
    const value = localStorage.getItem('bookit-language');
    if (value === 'en' || value === 'fr' || value === 'ar') return value;
  } catch {
  }
  return 'en';
}

export default function useAdminLanguage(
  providedLanguage?: AdminLanguage,
  onChange?: (language: AdminLanguage) => void,
) {
  const [localLanguage, setLocalLanguage] = useState(savedLanguage);
  const language = providedLanguage ?? localLanguage;
  const setLanguage = providedLanguage === undefined ? setLocalLanguage : onChange;

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('bookit-language', language);
    } catch {
    }
  }, [language]);

  return { language, setLanguage };
}
