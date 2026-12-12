type ErrorDetail = { field: string; rule: string; message: string };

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

function signalSessionChange(acrossTabs = false) {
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

// With this header the backend answers errors with 200 and puts the real status
// in X-BookIt-Status, so the browser console stays clean. Always read statusOf().
export const webClientHeaders = { 'X-BookIt-Client': 'web' };

export function statusOf(response: Response) {
  return Number(response.headers.get('X-BookIt-Status')) || response.status;
}

export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-BookIt-Client', webClientHeaders['X-BookIt-Client']);
  if (typeof options.body === 'string') headers.set('Content-Type', 'application/json');
  const response = await fetch(apiUrl(path), {
    ...options,
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
  });
  const endpoint = path.replace(/^\//, '');
  const status = statusOf(response);
  const failed = status >= 400;
  const changesSession = options.method === 'POST' && (endpoint === 'auth/login' || endpoint === 'auth/logout');
  if (!failed && changesSession) signalSessionChange(true);
  if (failed) {
    if (status === 401 && endpoint !== 'auth/session' && endpoint !== 'auth/login' && !options.signal?.aborted) {
      signalSessionChange();
    }
    const body = response.headers.get('content-type')?.includes('json')
      ? await response.json().catch(() => undefined)
      : undefined;
    throw new ApiError(status, body?.message || String(status),
      body?.code, Array.isArray(body?.details) ? body.details : []);
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}

export function needsSessionRevalidation(error: unknown) {
  return error instanceof ApiError && error.status === 403;
}
