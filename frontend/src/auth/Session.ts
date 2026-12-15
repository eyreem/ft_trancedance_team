import { createContext, useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { logout, type ApiUser } from '../api/auth';
import { ApiError, request, sessionChangedEvent } from '../api/http';
import { clearReservationDraft, readReservationDraft } from '../pages/student/reservationDraft';

export function accountError(error: unknown) {
  if (!(error instanceof ApiError)) return;
  if (error.code === 'ACCOUNT_PENDING') return 'pending';
  if (error.code === 'ACCOUNT_REJECTED') return 'rejected';
  if (error.code === 'ACCOUNT_SUSPENDED') return 'suspended';
}

export function accountStatus(user?: ApiUser) {
  if (user?.status === 'PENDING') return 'pending';
  if (user?.status === 'REJECTED') return 'rejected';
  if (user?.status === 'SUSPENDED') return 'suspended';
}

export const SessionContext = createContext<ReturnType<typeof useSession> | null>(null);

export function useSession() {
  const [state, setState] = useState<{ checking: boolean; user?: ApiUser; error?: unknown }>({ checking: true });
  const [revision, setRevision] = useState(0);
  const [notificationRevision, setNotificationRevision] = useState(0);
  const [connected, setConnected] = useState(false);
  const pending = useRef<AbortController>(null);

  const loadSession = useCallback(() => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    request<{ user: ApiUser | null }>('auth/session', { signal: controller.signal }).then(
      ({ user }) => {
        if (controller.signal.aborted) return;
        if (!readReservationDraft(user?.status === 'APPROVED' && user.role === 'STUDENT' ? user.id : undefined)) {
          clearReservationDraft();
        }
        setState({ checking: false, user: user ?? undefined });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ checking: false, error });
      },
    );
  }, []);

  const check = useCallback((clear = false) => {
    if (clear) setState({ checking: true });
    else setState((previous) => ({ ...previous, checking: true, error: undefined }));
    loadSession();
  }, [loadSession]);

  const refresh = useCallback(() => check(), [check]);
  useEffect(() => {
    const sessionChanged = () => {
      clearReservationDraft();
      check(true);
    };
    const focus = () => loadSession();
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
  const isStudent = state.user?.role === 'STUDENT';
  useEffect(() => {
    if (!userId) return;
    const socket = io({ withCredentials: true });
    let synchronized = false;
    const reload = () => setRevision((value) => value + 1);
    socket.on('campus.sync', () => {
      setConnected(true);
      if (synchronized) reload();
      synchronized = true;
    });
    socket.on('availability.changed', reload);
    socket.on('rooms.changed', reload);
    socket.on('notifications.changed', () => {
      if (isStudent) setNotificationRevision((value) => value + 1);
      else reload();
    });
    socket.on('booking.changed', reload);
    socket.on('admin.changed', reload);
    socket.on('account.changed', () => check(true));
    socket.on('disconnect', (reason) => {
      setConnected(false);
      if (reason === 'io server disconnect') check(true);
    });
    socket.on('connect_error', (error) => {
      if (error.message === 'UNAUTHENTICATED') check(true);
    });
    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      setConnected(false);
    };
  }, [userId, isStudent, check]);

  const signOut = useCallback(async () => { await logout(); }, []);
  return { ...state, revision, notificationRevision, connected, refresh, signOut };
}
