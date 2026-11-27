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

export const sessionChangedEvent = 'bookit:session-changed';

export function signalSessionChange(acrossTabs = false) {
  window.dispatchEvent(new Event(sessionChangedEvent));
  if (acrossTabs) {
    try {
      localStorage.setItem(sessionChangedEvent, String(performance.timeOrigin + performance.now()));
    } catch {
      // Focus revalidates the session if browser storage is disabled.
    }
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
  const endpoint = path.replace(/^\//, '');
  const changesSession = options.method === 'POST' && (endpoint === 'auth/login' || endpoint === 'auth/logout');
  if (response.ok && changesSession) signalSessionChange(true);
  if (!response.ok) {
    if (response.status === 401 && endpoint !== 'auth/me' && endpoint !== 'auth/login' && !options.signal?.aborted) {
      signalSessionChange();
    }
    const body = response.headers.get('content-type')?.includes('json')
      ? await response.json().catch(() => undefined)
      : undefined;
    throw new ApiError(response.status, body?.message || String(response.status),
      body?.code, Array.isArray(body?.details) ? body.details : []);
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}

export function needsSessionRevalidation(error: unknown) {
  return error instanceof ApiError && error.status === 403;
}
