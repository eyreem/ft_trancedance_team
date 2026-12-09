import { Alert, Avatar, Button, Card, Checkbox, ConfirmDialog, EmptyState, Input, Select, StatusBadge, statusTone, Table } from '../../../components';
import { Link } from 'react-router';
import { adminLayoutText } from '../../../i18n/admin/adminLayout';
import { apiErrorMessage } from '../../../i18n/apiErrors';
import { formatDate } from '../adminHelpers';
import AdminLayout, { type PageProps } from '../AdminLayout';
import Pagination from '../ui/Pagination';
import { useUsers } from './useUsers';


export default function Users({ language }: PageProps) {
  const page = useUsers(language);
  const { text } = page;

  return (
    <AdminLayout
      language={language}
      activePage="users"
      title={text.users}
      description={text.usersDescription}
      loading={page.api.loading && !page.api.data}
      error={page.api.error}
      onRetry={page.api.reload}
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
              value={page.query}
              onChange={(event) => {
                page.setQuery(event.target.value);
                page.setPage(1);
              }}
            />
          </div>
          <Select
            id="users-status"
            label={text.status}
            value={page.status}
            onChange={(event) => {
              page.setSearchParams(event.target.value ? { status: event.target.value } : {});
              page.setPage(1);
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
            value={page.role}
            onChange={(event) => {
              page.setRole(event.target.value);
              page.setPage(1);
            }}
          >
            <option value="">{text.allRoles}</option>
            <option value="student">{text.student}</option>
            <option value="admin">{text.admin}</option>
            <option value="moderator">{text.moderator}</option>
          </Select>
        </div>
        {page.rows.length === 0 ? (
          <EmptyState
            icon="people"
            title={text.noResults}
            action={
              page.hasFilters && (
                <Button variant="outline-secondary" onClick={page.clearFilters}>
                  {adminLayoutText[language].clearFilters}
                </Button>
              )
            }
          />
        ) : (
          <Table caption={text.users} columns={[text.name, text.role, text.status, text.submitted, text.actions]}>
            {page.rows.map((user) => (
              <tr key={user.id} role="row">
                <td role="cell" className="is-main" data-label={text.name}>
                  <div className="admin-person">
                    <Avatar name={user.name} size={44} />
                    <span>
                      <Link className="admin-row-link" to={`/admin/users/${user.id}/edit`}>
                        <bdi>{user.name}</bdi>
                      </Link>
                      <small>
                        <bdi>{user.email}</bdi>
                      </small>
                    </span>
                  </div>
                </td>
                <td role="cell" data-label={text.role}>
                  {text[user.role]}
                </td>
                <td role="cell" data-label={text.status}>
                  <StatusBadge tone={statusTone[user.status]}>{text[user.status]}</StatusBadge>
                </td>
                <td role="cell" data-label={text.submitted}>
                  <span className="admin-muted">{formatDate(user.createdAt.slice(0, 10), language)}</span>
                </td>
                <td role="cell" className="is-actions" data-label={text.actions}>
                  <div className="admin-row-actions">
                    {user.role === 'student' && (user.status === 'pending' || user.status === 'rejected') && (
                      <Button disabled={page.locked} onClick={() => page.review(user, 'approve')}>
                        {text.approve}
                      </Button>
                    )}
                    {user.role === 'student' && user.status === 'pending' && (
                      <Button variant="outline-danger" disabled={page.locked} onClick={() => page.review(user, 'reject')}>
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
        {page.filtered.length > 0 && (
          <Pagination
            language={language}
            page={page.currentPage}
            pageSize={page.pageSize}
            total={page.filtered.length}
            onChange={page.setPage}
          />
        )}
      </Card>
      <Alert variant="info">{text.accessHint}</Alert>
      <ConfirmDialog
        open={page.confirmation !== null}
        title={page.confirmation?.action === 'approve' ? text.approve : text.reject}
        tone={page.confirmation?.action === 'approve' ? 'primary' : 'danger'}
        onCancel={() => page.setConfirmation(null)}
        onConfirm={page.confirmReview}
        busy={page.busy}
        error={apiErrorMessage(page.actionError, language) || page.actionError}
        confirmDisabled={page.locked || (page.confirmation?.action === 'approve' && !page.verified)}
        confirmLabel={page.confirmation?.action === 'approve' ? text.approve : text.reject}
        cancelLabel={text.cancel}
        closeLabel={text.close}
      >
        <p>
          <strong>
            <bdi>{page.confirmation?.user.name}</bdi>
          </strong>
          <br />
          <bdi>{page.confirmation?.user.email}</bdi>
        </p>
        {page.confirmation?.action === 'approve' && (
          <>
            <p>{text.eligibilityHint}</p>
            <Checkbox
              id="users-eligibility"
              label={text.eligibility}
              checked={page.verified}
              disabled={page.busy}
              onChange={(event) => page.setVerified(event.target.checked)}
            />
          </>
        )}
      </ConfirmDialog>
    </AdminLayout>
  );
}
