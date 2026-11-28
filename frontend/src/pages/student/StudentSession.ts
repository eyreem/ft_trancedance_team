import { createContext, useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { logout, type ApiUser } from '../../api/auth';
import { ApiError, request, sessionChangedEvent } from '../../api/http';

const accountErrors = {
  ACCOUNT_PENDING: 'pending',
  ACCOUNT_REJECTED: 'rejected',
  ACCOUNT_SUSPENDED: 'suspended',
} as const;

export function accountError(error: unknown) {
  return error instanceof ApiError && error.code && Object.hasOwn(accountErrors, error.code)
    ? accountErrors[error.code as keyof typeof accountErrors] : undefined;
}

export function accountStatus(user?: ApiUser) {
  if (user?.status === 'PENDING') return 'pending';
  if (user?.status === 'REJECTED') return 'rejected';
  if (user?.status === 'SUSPENDED') return 'suspended';
}

export const StudentSession = createContext<ReturnType<typeof useStudentSession> | null>(null);

export function useStudentSession() {
  const [state, setState] = useState<{ checking: boolean; user?: ApiUser; error?: unknown }>({ checking: true });
  const [revision, setRevision] = useState(0);
  const pending = useRef<AbortController>(null);

  const loadSession = useCallback((refreshData = false) => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    request<ApiUser>('auth/me', { signal: controller.signal }).then(
      (user) => {
        if (controller.signal.aborted) return;
        setState({ checking: false, user });
        if (refreshData) setRevision((value) => value + 1);
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ checking: false, error: error instanceof ApiError && error.status === 401 ? undefined : error });
      },
    );
  }, []);

  const check = useCallback((clear = false, refreshData = false) => {
    setState((previous) => clear ? { checking: true } : { ...previous, checking: true, error: undefined });
    loadSession(refreshData);
  }, [loadSession]);

  const refresh = useCallback(() => check(), [check]);
  useEffect(() => {
    const sessionChanged = () => check(true);
    const focus = () => check(false, true);
    const onStorage = (event: StorageEvent) => {
      if (event.key === sessionChangedEvent) sessionChanged();
    };
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) focus(); };
    loadSession();
    window.addEventListener(sessionChangedEvent, sessionChanged);
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', focus);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      pending.current?.abort();
      window.removeEventListener(sessionChangedEvent, sessionChanged);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', focus);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [check, loadSession]);

  const userId = state.user?.status === 'APPROVED' ? state.user.id : undefined;
  useEffect(() => {
    if (!userId) return;
    const socket = io({ withCredentials: true });
    const reload = () => setRevision((value) => value + 1);
    socket.on('campus.sync', reload);
    socket.on('notifications.changed', reload);
    socket.on('booking.changed', reload);
    socket.on('admin.changed', reload);
    socket.on('account.changed', () => check(true));
    socket.on('disconnect', (reason) => {
      if (reason === 'io server disconnect') check(true);
    });
    socket.on('connect_error', (error) => {
      if (error.message === 'UNAUTHENTICATED') check(true);
    });
    return () => { socket.removeAllListeners(); socket.disconnect(); };
  }, [userId, check]);

  const signOut = useCallback(async () => { await logout(); }, []);
  return { ...state, revision, refresh, signOut };
}
