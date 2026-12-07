import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Alert, Avatar, Button, Card, Checkbox, ConfirmDialog, EmptyState, Input, Select, Table } from '../../components';
import { adminLayoutText } from '../../i18n/admin/adminLayout';
import { usersText } from '../../i18n/admin/users';
import { apiErrorMessage } from '../../i18n/apiErrors';
import { apiRequest, useAdminData, toAdminUser, type ApiUser } from './adminApi';
import type { AdminUser } from './adminData';
import { formatDate } from './adminHelpers';
import AdminLayout, { type PageProps } from './AdminLayout';
import Pagination from './ui/Pagination';

const pageSize = 10;
const statusTones = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  suspended: 'danger',
} as const;

export default function Users({ language }: PageProps) {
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
  const api = useAdminData<{ users: ApiUser[] }>('admin/users');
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
      await apiRequest(`admin/users/${confirmation.user.id}/${confirmation.action}`, { method: 'PATCH' });
      setConfirmation(null);
      api.reload();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : text.actionError);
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

  return (
    <AdminLayout
      language={language}
      activePage="users"
      title={text.users}
      description={text.usersDescription}
      loading={api.loading && !api.data}
      error={api.error}
      onRetry={api.reload}
      actions={
        <Link className="btn btn-primary" to="/admin/users/new">
          <i className="bi bi-plus-lg" aria-hidden="true" />
          {text.createUser}
        </Link>
      }
    >
      <Card flush>
        <div className="admin-filters">
          <div className="admin-search is-wide">
            <Input
              id="users-search"
              type="search"
              label={text.search}
              placeholder={text.searchHint}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
            />
          </div>
          <Select
            id="users-status"
            label={text.status}
            value={status}
            onChange={(event) => {
              setSearchParams(event.target.value ? { status: event.target.value } : {});
              setPage(1);
            }}
          >
            <option value="">{text.allStatuses}</option>
            {(['pending', 'approved', 'rejected', 'suspended'] as const).map((value) => (
              <option key={value} value={value}>
                {text[value]}
              </option>
            ))}
          </Select>
          <Select
            id="users-role"
            label={text.role}
            value={role}
            onChange={(event) => {
              setRole(event.target.value);
              setPage(1);
            }}
          >
            <option value="">{text.allRoles}</option>
            <option value="student">{text.student}</option>
            <option value="admin">{text.admin}</option>
            <option value="moderator">{text.moderator}</option>
          </Select>
        </div>
        {rows.length === 0 ? (
          <EmptyState icon="people" title={text.noResults} action={hasFilters && (
            <Button variant="outline-secondary" onClick={clearFilters}>{adminLayoutText[language].clearFilters}</Button>
          )} />
        ) : (
          <Table
            caption={text.users}
            columns={[text.name, text.role, text.status, text.submitted, text.actions]}
          >
            {rows.map((user) => (
              <tr key={user.id} role="row">
                <td role="cell" className="is-main" data-label={text.name}>
                  <div className="admin-person">
                    <Avatar name={user.name} size={44} />
                    <span>
                      <Link className="admin-row-link" to={`/admin/users/${user.id}/edit`}><bdi>{user.name}</bdi></Link>
                      <small><bdi>{user.email}</bdi></small>
                    </span>
                  </div>
                </td>
                <td role="cell" data-label={text.role}>{text[user.role]}</td>
                <td role="cell" data-label={text.status}>
                  <span className={`badge bookit-status text-bg-${statusTones[user.status]}`}>{text[user.status]}</span>
                </td>
                <td role="cell" data-label={text.submitted}>
                  <span className="admin-muted">{formatDate(user.createdAt.slice(0, 10), language)}</span>
                </td>
                <td role="cell" className="is-actions" data-label={text.actions}>
                  <div className="admin-row-actions">
                    {user.role === 'student' &&
                      (user.status === 'pending' || user.status === 'rejected') && (
                        <Button disabled={locked} onClick={() => review(user, 'approve')}>
                          {text.approve}
                        </Button>
                      )}
                    {user.role === 'student' && user.status === 'pending' && (
                      <Button variant="outline-danger" disabled={locked} onClick={() => review(user, 'reject')}>
                        {text.reject}
                      </Button>
                    )}
                    <Link className="btn btn-soft" to={`/admin/users/${user.id}/edit`}>
                      <i className="bi bi-pencil" aria-hidden="true" />
                      {text.edit}
                    </Link>
                    {user.status !== 'pending' && (
                      <Link className="btn btn-soft" to={`/admin/users/${user.id}/activity`}>
                        <i className="bi bi-activity" aria-hidden="true" />
                        {text.activity}
                      </Link>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
        {filtered.length > 0 && (
          <Pagination language={language} page={currentPage} pageSize={pageSize} total={filtered.length} onChange={setPage} />
        )}
      </Card>
      <Alert variant="info">{text.accessHint}</Alert>
      <ConfirmDialog
        open={confirmation !== null}
        title={confirmation?.action === 'approve' ? text.approve : text.reject}
        tone={confirmation?.action === 'approve' ? 'primary' : 'danger'}
        onCancel={() => setConfirmation(null)}
        onConfirm={confirmReview}
        busy={busy}
        error={apiErrorMessage(actionError, language) || actionError}
        confirmDisabled={locked || (confirmation?.action === 'approve' && !verified)}
        confirmLabel={confirmation?.action === 'approve' ? text.approve : text.reject}
        cancelLabel={text.cancel}
        closeLabel={text.close}
      >
        <p><strong><bdi>{confirmation?.user.name}</bdi></strong><br /><bdi>{confirmation?.user.email}</bdi></p>
        {confirmation?.action === 'approve' && (
          <>
            <p>{text.eligibilityHint}</p>
            <Checkbox
              id="users-eligibility"
              label={text.eligibility}
              checked={verified}
              disabled={busy}
              onChange={(event) => setVerified(event.target.checked)}
            />
          </>
        )}
      </ConfirmDialog>
    </AdminLayout>
  );
}
