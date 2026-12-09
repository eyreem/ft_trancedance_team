import { useState } from 'react';
import { apiKeysPath, createApiKey, revokeApiKey, type ApiKey, type ApiScope } from '../../../api/admin/apiKeys';
import { apiAccessText } from '../../../i18n/admin/apiAccess';
import type { Language } from '../../../i18n/languages';
import { apiUrl } from '../../../api/http';
import { campusMidnight, dateKey, errorMessage, useNow } from '../adminHelpers';
import { useAdminData } from '../useAdminData';

const scopes: ApiScope[] = ['rooms:read', 'rooms:write'];

export function useApiAccess(language: Language) {
  const text = apiAccessText[language];
  const baseUrl = window.location.origin + apiUrl('api/public');
  const now = useNow();
  const today = dateKey(new Date(now).toISOString());
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [permissions, setPermissions] = useState<ApiScope[]>(['rooms:read']);
  const [expiresAt, setExpiresAt] = useState('');
  const [secret, setSecret] = useState('');
  const [copyStatus, setCopyStatus] = useState<'' | 'copied' | 'copyFailed'>('');
  const [revoking, setRevoking] = useState<ApiKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const api = useAdminData<{ keys: ApiKey[] }>(apiKeysPath);
  const keyList = api.data?.keys ?? [];
  const canCreate = Boolean(
    name.trim() &&
    permissions.length &&
    expiresAt &&
    expiresAt >= today,
  );

  async function create() {
    if (busy || !canCreate) return;
    setBusy(true);
    setActionError('');
    try {
      const result = await createApiKey({
        name: name.trim(),
        scopes: permissions,
        expiresAt: campusMidnight(expiresAt, 1),
      });
      api.reload();
      setCreating(false);
      setSecret(result.key);
      setCopyStatus('');
      setName('');
      setExpiresAt('');
      setPermissions(['rooms:read']);
    } catch (error) {
      setActionError(errorMessage(error, text.actionError));
    } finally {
      setBusy(false);
    }
  }

  async function revoke() {
    if (busy || !revoking) return;
    setBusy(true);
    setActionError('');
    try {
      await revokeApiKey(revoking.id);
      api.reload();
      setRevoking(null);
    } catch (error) {
      setActionError(errorMessage(error, text.actionError));
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(secret);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('copyFailed');
    }
  }

  function togglePermission(scope: ApiScope, checked: boolean) {
    setPermissions(checked ? [...permissions, scope] : permissions.filter((value) => value !== scope));
  }

  return {
    togglePermission,
    text,
    baseUrl,
    now,
    today,
    creating,
    setCreating,
    name,
    setName,
    permissions,
    expiresAt,
    setExpiresAt,
    secret,
    setSecret,
    copyStatus,
    setCopyStatus,
    revoking,
    setRevoking,
    busy,
    actionError,
    api,
    keyList,
    canCreate,
    create,
    revoke,
    copy,
    scopes,
  };
}
