import { useState } from 'react';
import { Link } from 'react-router';
import { Avatar, Button, Checkbox, ConfirmDialog, Input, Select, StatusBadge, statusTone, TableCell, TableRow } from '../../../components';
import { approveUser, rejectUser, toAdminUser, usersPath, type AdminUser, type ApiUser } from '../../../api/admin/users';
import { usersText } from '../../../language/translations/admin/users';
import { errorCode, errorText, formatDate } from '../adminHelpers';
import type { PageProps } from '../components/ContentPage';
import TablePage from '../components/TablePage';
import Pagination from '../components/Pagination';
import { useAdminData } from '../useAdminData';

const usersPerPage = 10;

export default function Users({ language }: PageProps) {
  const text = usersText[language];

  const usersRequest = useAdminData<{ users: ApiUser[] }>(usersPath);
  const allUsers = usersRequest.data?.users.map(toAdminUser) ?? [];

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [pageNumber, setPageNumber] = useState(1);
  const [pendingReview, setPendingReview] = useState<{ user: AdminUser; action: 'approve' | 'reject' } | null>(null);
  const [eligibilityChecked, setEligibilityChecked] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const searchWords = search.trim().toLocaleLowerCase(language);
  const matchingUsers = allUsers.filter((user) => {
    const matchesSearch = `${user.name} ${user.email}`.toLocaleLowerCase(language).includes(searchWords);
    const matchesStatus = statusFilter === '' || user.status === statusFilter;
    const matchesRole = roleFilter === '' || user.role === roleFilter;
    return matchesSearch && matchesStatus && matchesRole;
  });
  const lastPage = Math.max(1, Math.ceil(matchingUsers.length / usersPerPage));
  const currentPage = Math.min(pageNumber, lastPage);
  const visibleUsers = matchingUsers.slice((currentPage - 1) * usersPerPage, currentPage * usersPerPage);
  const hasFilters = Boolean(search || statusFilter || roleFilter);
  const isLocked = isBusy || usersRequest.loading;
  const isApproving = pendingReview?.action === 'approve';

  function changeSearch(value: string) {
    setSearch(value);
    setPageNumber(1);
  }

  function changeStatus(value: string) {
    setStatusFilter(value);
    setPageNumber(1);
  }

  function changeRole(value: string) {
    setRoleFilter(value);
    setPageNumber(1);
  }

  function clearFilters() {
    setSearch('');
    setStatusFilter('');
    setRoleFilter('');
    setPageNumber(1);
  }

  function askToReview(user: AdminUser, action: 'approve' | 'reject') {
    setPendingReview({ user, action });
    setEligibilityChecked(false);
    setActionError('');
  }

  async function confirmReview() {
    if (isLocked || !pendingReview) return;
    if (isApproving && !eligibilityChecked) return;
    setIsBusy(true);
    setActionError('');
    try {
      if (isApproving) await approveUser(pendingReview.user.id);
      else await rejectUser(pendingReview.user.id);
      setPendingReview(null);
      usersRequest.reload();
    } catch (error) {
      setActionError(errorCode(error, text.actionError));
    } finally {
      setIsBusy(false);
    }
  }

  function showCreateButton() {
    return (
      <Link className="btn btn-primary" to="/admin/users/new">
        <i className="bi bi-plus-lg" aria-hidden="true" />
        {text.createUser}
      </Link>
    );
  }

  function showFilters() {
    return (
      <>
        <Input
          id="users-search"
          type="search"
          label={text.search}
          placeholder={text.searchHint}
          value={search}
          onChange={(event) => changeSearch(event.target.value)}
        />
        <Select
          id="users-status"
          label={text.status}
          value={statusFilter}
          onChange={(event) => changeStatus(event.target.value)}
        >
          <option value="">{text.allStatuses}</option>
          {(['pending', 'approved', 'rejected', 'suspended'] as const).map((status) => (
            <option key={status} value={status}>{text[status]}</option>
          ))}
        </Select>
        <Select
          id="users-role"
          label={text.role}
          value={roleFilter}
          onChange={(event) => changeRole(event.target.value)}
        >
          <option value="">{text.allRoles}</option>
          <option value="student">{text.student}</option>
          <option value="admin">{text.admin}</option>
          <option value="moderator">{text.moderator}</option>
        </Select>
      </>
    );
  }

  function showPagination() {
    return (
      matchingUsers.length > 0 && (
        <Pagination
          language={language}
          page={currentPage}
          pageSize={usersPerPage}
          total={matchingUsers.length}
          onChange={setPageNumber}
        />
      )
    );
  }

  function showReviewDialog() {
    return (
      <ConfirmDialog
        open={pendingReview !== null}
        title={isApproving ? text.approve : text.reject}
        tone={isApproving ? 'primary' : 'danger'}
        onCancel={() => setPendingReview(null)}
        onConfirm={confirmReview}
        busy={isBusy}
        error={errorText(actionError, language)}
        confirmDisabled={isLocked || (isApproving && !eligibilityChecked)}
        confirmLabel={isApproving ? text.approve : text.reject}
        cancelLabel={text.cancel}
        closeLabel={text.close}
      >
        <p>
          <strong><bdi>{pendingReview?.user.name}</bdi></strong>
          <br />
          <bdi>{pendingReview?.user.email}</bdi>
        </p>
        {isApproving && (
          <>
            <p>{text.eligibilityHint}</p>
            <Checkbox
              id="users-eligibility"
              label={text.eligibility}
              checked={eligibilityChecked}
              disabled={isBusy}
              onChange={(event) => setEligibilityChecked(event.target.checked)}
            />
          </>
        )}
      </ConfirmDialog>
    );
  }

  function showUserRow(user: AdminUser) {
    return (
      <TableRow key={user.id}>
        <TableCell label={text.name} kind="main">
          <div className="d-flex align-items-center gap-3 text-break">
            <Avatar name={user.name} size={44} />
            <span className="d-grid">
              <Link className="fw-bold text-body text-decoration-none" to={`/admin/users/${user.id}/edit`}>
                <bdi>{user.name}</bdi>
              </Link>
              <small className="text-body-secondary"><bdi>{user.email}</bdi></small>
            </span>
          </div>
        </TableCell>
        <TableCell label={text.role}>{text[user.role]}</TableCell>
        <TableCell label={text.status}>
          <StatusBadge tone={statusTone[user.status]}>{text[user.status]}</StatusBadge>
        </TableCell>
        <TableCell label={text.submitted}>
          <span className="m-0 small text-body-secondary">{formatDate(user.createdAt.slice(0, 10), language)}</span>
        </TableCell>
        <TableCell label={text.actions} kind="actions">
          <div className="admin-row-actions d-flex gap-2">
            {user.role === 'student' && (user.status === 'pending' || user.status === 'rejected') && (
              <Button disabled={isLocked} onClick={() => askToReview(user, 'approve')}>{text.approve}</Button>
            )}
            {user.role === 'student' && user.status === 'pending' && (
              <Button variant="outline-danger" disabled={isLocked} onClick={() => askToReview(user, 'reject')}>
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
        </TableCell>
      </TableRow>
    );
  }

  return (
    <TablePage
      language={language}
      activePage="users"
      title={text.users}
      loading={usersRequest.isFirstLoad}
      error={usersRequest.error}
      onRetry={usersRequest.reload}
      actions={showCreateButton()}
      filters={showFilters()}
      columns={[text.name, text.role, text.status, text.submitted, text.actions]}
      isEmpty={visibleUsers.length === 0}
      emptyIcon="people"
      emptyTitle={text.noResults}
      onClearFilters={hasFilters ? clearFilters : undefined}
      pagination={showPagination()}
      dialogs={showReviewDialog()}
    >
      {visibleUsers.map((user) => showUserRow(user))}
    </TablePage>
  );
}
