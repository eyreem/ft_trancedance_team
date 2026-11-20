import { useEffect, useState } from 'react';
import type { Language } from './languages';

function savedLanguage(): Language
{
  const value = localStorage.getItem('bookit-language');

  if (value === 'en' || value === 'fr' || value === 'ar') return value;
  return 'en';
}

export function useLanguage(providedLanguage?: Language, onChange?: (language: Language) => void)
{
  const [localLanguage, setLocalLanguage] = useState(savedLanguage);

  let language = localLanguage;
  let setLanguage = onChange;

  if (providedLanguage === undefined) setLanguage = setLocalLanguage;
  else language = providedLanguage;

  useEffect(() =>
  {
    document.documentElement.lang = language;

    if (language === 'ar') document.documentElement.dir = 'rtl';
    else document.documentElement.dir = 'ltr';

    localStorage.setItem('bookit-language', language);
  }, [language]);

  return { language, setLanguage };
}
