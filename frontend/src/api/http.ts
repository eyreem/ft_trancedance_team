export type ErrorDetail = { field: string; rule: string; message: string };

export class ApiError extends Error {
  status: number;
  code?: string;
  details: ErrorDetail[];

  constructor(status: number, message: string, code?: string, details: ErrorDetail[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function apiUrl(path: string) {
  return '/campus-api/' + path.replace(/^\//, '');
}

export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (typeof options.body === 'string') headers.set('Content-Type', 'application/json');
  const response = await fetch(apiUrl(path), {
    ...options,
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
  });
  if (!response.ok) {
    const body = response.headers.get('content-type')?.includes('json')
      ? await response.json().catch(() => undefined)
      : undefined;
    throw new ApiError(response.status, body?.message || String(response.status),
      body?.code, Array.isArray(body?.details) ? body.details : []);
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}

export function isSessionError(error: unknown) {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}
