import { ApiError, request } from '../http';

export async function apiRequest<T>(path: string, options: RequestInit = {}) {
  try {
    return await request<T>(path, options);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    let message = error.code || String(error.status);
    if (error.status === 400 && error.details.length) {
      message = error.details.map((item) => item.message).join(' · ');
    }
    throw new Error(message);
  }
}
