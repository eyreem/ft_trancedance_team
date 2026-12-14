import { request } from './http';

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

export type ApiUser = {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'MODERATOR' | 'STUDENT';
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  createdAt: string;
  isPrimaryAdmin?: boolean;
};

export const login = (values: LoginValues) =>
  request<ApiUser>('auth/login', { method: 'POST', body: JSON.stringify(values) });

export const register = (values: RegistrationValues) =>
  request<ApiUser>('auth/register', { method: 'POST', body: JSON.stringify(values) });

export const logout = () => request<{ success: true }>('auth/logout', { method: 'POST' });
