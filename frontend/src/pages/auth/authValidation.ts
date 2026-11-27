import type { LoginValues, RegistrationValues } from './authTypes';

export type LoginErrors = Partial<Record<keyof LoginValues, string>>;
export type RegistrationFormValues = Omit<RegistrationValues, 'acceptedTerms'> & {
  confirmPassword: string;
  acceptedTerms: boolean;
};
export type RegistrationErrors = Partial<Record<keyof RegistrationFormValues, string>>;

type ValidationMessages = {
  required: string;
  email: string;
  passwordRule: string;
  passwordMismatch: string;
  terms: string;
  tooLong: string;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,72}$/;

export function validateLogin(values: LoginValues, messages: ValidationMessages): LoginErrors {
  const errors: LoginErrors = {};
  if (!values.email.trim()) errors.email = messages.required;
  else if (!emailPattern.test(values.email.trim())) errors.email = messages.email;
  if (!values.password) errors.password = messages.required;
  else if (new TextEncoder().encode(values.password).length > 72) errors.password = messages.tooLong;
  return errors;
}

export function validateRegistration(
  values: RegistrationFormValues,
  messages: ValidationMessages,
): RegistrationErrors {
  const errors: RegistrationErrors = {};
  if (!values.fullName.trim()) errors.fullName = messages.required;
  if (!values.email.trim()) errors.email = messages.required;
  else if (!emailPattern.test(values.email.trim())) errors.email = messages.email;
  if (!values.password) errors.password = messages.required;
  else if (new TextEncoder().encode(values.password).length > 72) errors.password = messages.tooLong;
  else if (!passwordPattern.test(values.password)) errors.password = messages.passwordRule;
  if (!values.confirmPassword) errors.confirmPassword = messages.required;
  else if (values.confirmPassword !== values.password) errors.confirmPassword = messages.passwordMismatch;
  if (!values.acceptedTerms) errors.acceptedTerms = messages.terms;
  return errors;
}
