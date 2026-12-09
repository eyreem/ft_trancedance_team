import { useEffect, useRef, useState } from 'react';
import {
  deleteNotification,
  markAllNotificationsRead,
  markNotificationRead,
  notificationsPath,
  type AdminNotification,
} from '../../../api/admin/notifications';
import { adminLayoutText } from '../../../i18n/admin/adminLayout';
import { notificationsText } from '../../../i18n/admin/notifications';
import type { Language } from '../../../i18n/languages';
import { useAdminData } from '../useAdminData';
import { errorMessage } from '../adminHelpers';

export function useNotifications(language: Language) {
  const text = notificationsText[language];
  const common = adminLayoutText[language];
  const api = useAdminData<{ notifications: AdminNotification[] }>(notificationsPath);
  const source = api.data?.notifications ?? [];
  const [menuOpen, setMenuOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const visible = source.slice(0, expanded ? 10 : 4);
  const unread = source.some((item) => !item.isRead);
  const locked = busy || api.loading;

  function close() {
    setMenuOpen(false);
    setExpanded(false);
  }

  useEffect(() => {
    if (!menuOpen) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) close();
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        close();
        trigger.current?.focus();
      }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [menuOpen]);

  async function markRead(id?: string) {
    if (locked) return;
    setBusy(true);
    setActionError('');
    try {
      if (id) await markNotificationRead(id);
      else await markAllNotificationsRead();
    } catch (error) {
      setActionError(errorMessage(error, text.actionError));
    } finally {
      api.reload();
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (locked) return;
    setBusy(true);
    setActionError('');
    try {
      await deleteNotification(id);
    } catch (error) {
      setActionError(errorMessage(error, text.actionError));
    } finally {
      api.reload();
      setBusy(false);
    }
  }

  return {
    text,
    common,
    api,
    source,
    menuOpen,
    setMenuOpen,
    expanded,
    setExpanded,
    actionError,
    root,
    trigger,
    visible,
    unread,
    locked,
    close,
    markRead,
    remove,
  };
}
