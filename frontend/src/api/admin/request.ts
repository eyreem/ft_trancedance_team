import { ApiError, request } from '../http';

export async function apiRequest<T>(path: string, options: RequestInit = {}) {
  try {
    return await request<T>(path, options);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    // The code is translated on screen; the server messages are English only.
    throw new Error(error.code || String(error.status), { cause: error });
  }
}
