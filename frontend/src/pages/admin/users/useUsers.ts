import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { approveUser, rejectUser, toAdminUser, usersPath, type AdminUser, type ApiUser } from '../../../api/admin/users';
import { usersText } from '../../../i18n/admin/users';
import type { Language } from '../../../i18n/languages';
import { useAdminData } from '../useAdminData';
import { errorMessage } from '../adminHelpers';

const pageSize = 10;

export function useUsers(language: Language) {
  const text = usersText[language];
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const status = searchParams.get('status') ?? '';
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [confirmation, setConfirmation] = useState<{ user: AdminUser; action: 'approve' | 'reject' } | null>(null);
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const searchText = query.trim().toLocaleLowerCase(language);
  const api = useAdminData<{ users: ApiUser[] }>(usersPath);
  const userList = api.data?.users.map(toAdminUser) ?? [];

  const filtered = userList.filter((user) => {
    const matchesStatus = status === '' || user.status === status;
    const matchesRole = role === '' || user.role === role;
    const userText = `${user.name} ${user.email}`.toLocaleLowerCase(language);
    const matchesSearch = userText.includes(searchText);

    return matchesStatus && matchesRole && matchesSearch;
  });

  const totalPages = Math.ceil(filtered.length / pageSize);
  const currentPage = Math.min(page, Math.max(1, totalPages));
  const rows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const hasFilters = Boolean(query || status || role);
  const locked = busy || api.loading;

  function review(user: AdminUser, action: 'approve' | 'reject') {
    setConfirmation({ user, action });
    setVerified(false);
    setActionError('');
  }

  async function confirmReview() {
    if (locked || !confirmation) return;
    if (confirmation.action === 'approve' && !verified) return;
    setBusy(true);
    setActionError('');
    try {
      if (confirmation.action === 'approve') await approveUser(confirmation.user.id);
      else await rejectUser(confirmation.user.id);
      setConfirmation(null);
      api.reload();
    } catch (error) {
      setActionError(errorMessage(error, text.actionError));
    } finally {
      setBusy(false);
    }
  }

  function clearFilters() {
    setQuery('');
    setSearchParams({});
    setRole('');
    setPage(1);
  }

  return {
    text,
    setSearchParams,
    query,
    setQuery,
    status,
    role,
    setRole,
    setPage,
    confirmation,
    setConfirmation,
    verified,
    setVerified,
    busy,
    actionError,
    api,
    filtered,
    currentPage,
    rows,
    hasFilters,
    locked,
    review,
    confirmReview,
    clearFilters,
    pageSize,
  };
}

export function useUserRecord() {
  const { userId } = useParams();
  const api = useAdminData<{ users: ApiUser[] }>(userId ? usersPath : '');
  const found = api.data?.users.find((user) => user.id === userId);
  return { userId, api, record: found ? toAdminUser(found) : undefined };
}
