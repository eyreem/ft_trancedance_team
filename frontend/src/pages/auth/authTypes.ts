import type { AuthLanguage } from '../../i18n/auth';

export type AuthPageProps = {
  language?: AuthLanguage;
  onLanguageChange?: (language: AuthLanguage) => void;
  loading?: boolean;
  error?: string;
  preview?: boolean;
};

export type LoginValues = {
  email: string;
  password: string;
};

export type RegistrationValues = {
  fullName: string;
  email: string;
  password: string;
  acceptedTerms: true;
};
