import type { LoginValues, RegistrationValues } from './authTypes';

export type LoginErrors = Partial<Record<keyof LoginValues, string>>;
export type RegistrationFormValues = Omit<RegistrationValues, 'acceptedTerms'> & {
  confirmPassword: string;
  acceptedTerms: boolean;
};
export type RegistrationErrors = Partial<Record<keyof RegistrationFormValues, string>>;

export type ValidationMessages = {
  required: string;
  email: string;
  passwordRule: string;
  passwordMismatch: string;
  terms: string;
  tooLong: string;
};

export type PasswordRule = 'length' | 'lowercase' | 'uppercase' | 'number' | 'special';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).+$/;

/** The live checklist mirrors the server rule: 8+ characters, at most 72 UTF-8 bytes, and all four character classes. */
export function passwordChecks(password: string): Record<PasswordRule, boolean> {
  return {
    length: [...password].length >= 8 && new TextEncoder().encode(password).length <= 72,
    lowercase: /[a-z]/.test(password),
    uppercase: /[A-Z]/.test(password),
    number: /\d/.test(password),
    special: /[^A-Za-z\d]/.test(password),
  };
}

export function validateLogin(values: LoginValues, messages: ValidationMessages): LoginErrors {
  const errors: LoginErrors = {};
  if (!values.email.trim()) errors.email = messages.required;
  else if (values.email.trim().length > 254 || !emailPattern.test(values.email.trim())) errors.email = messages.email;
  if (!values.password) errors.password = messages.required;
  else if (new TextEncoder().encode(values.password).length > 72) errors.password = messages.tooLong;
  return errors;
}

export function validateRegistration(
  values: RegistrationFormValues,
  messages: ValidationMessages,
): RegistrationErrors {
  const errors: RegistrationErrors = {};
  const fullName = values.fullName.trim().replace(/\s+/g, ' ');
  if (!fullName) errors.fullName = messages.required;
  else if ([...fullName].length > 120) errors.fullName = messages.tooLong;
  if (!values.email.trim()) errors.email = messages.required;
  else if (values.email.trim().length > 254 || !emailPattern.test(values.email.trim())) errors.email = messages.email;
  if (!values.password) errors.password = messages.required;
  else if (new TextEncoder().encode(values.password).length > 72) errors.password = messages.tooLong;
  else if ([...values.password].length < 8 || !passwordPattern.test(values.password)) errors.password = messages.passwordRule;
  if (!values.confirmPassword) errors.confirmPassword = messages.required;
  else if (values.confirmPassword !== values.password) errors.confirmPassword = messages.passwordMismatch;
  if (!values.acceptedTerms) errors.acceptedTerms = messages.terms;
  return errors;
}
