import { useEffect, useState } from 'react';
import type { Language } from './languages';

function savedLanguage(): Language
{
  const value = localStorage.getItem('bookit-language');

  if (value === 'en' || value === 'fr' || value === 'ar') return value;
  return 'en';
}

export function useLanguage()
{
  const [language, setLanguage] = useState(savedLanguage);

  useEffect(() =>
  {
    document.documentElement.lang = language;

    if (language === 'ar') document.documentElement.dir = 'rtl';
    else document.documentElement.dir = 'ltr';

    localStorage.setItem('bookit-language', language);
  }, [language]);

  return { language, setLanguage };
}
