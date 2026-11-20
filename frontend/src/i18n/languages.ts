export type Language = 'en' | 'fr' | 'ar';

export const locales: Record<Language, string> = {
  en: 'en-GB',
  fr: 'fr-FR',
  ar: 'ar-MA',
};

export const languageLabels: Record<Language, string> = {
  en: 'Interface language',
  fr: 'Langue de l’interface',
  ar: 'لغة الواجهة',
};
