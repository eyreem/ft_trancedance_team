import { ApiError, request } from '../http';

export async function apiRequest<T>(path: string, options: RequestInit = {}) {
  try {
    return await request<T>(path, options);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    throw new Error(error.code || String(error.status), { cause: error });
  }
}
