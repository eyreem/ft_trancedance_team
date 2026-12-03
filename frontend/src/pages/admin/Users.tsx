import { useState } from 'react';
import { Link } from 'react-router';
import { Alert, Avatar, Button, Input, Select } from '../../components';
import { adminLayoutText } from '../../i18n/admin/adminLayout';
import { usersText } from '../../i18n/admin/users';
import { useAdminData, toAdminUser, type ApiUser } from './adminApi';
import { formatDate } from './adminHelpers';
import AdminLayout, { type PageProps } from './AdminLayout';
import Empty from './ui/Empty';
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
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [role, setRole] = useState('');
  const [sort, setSort] = useState('name');
  const [page, setPage] = useState(1);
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

  filtered.sort((firstUser, secondUser) => {
    if (sort === 'name') return firstUser.name.localeCompare(secondUser.name, language);

    return secondUser.createdAt.localeCompare(firstUser.createdAt);
  });
  const totalPages = Math.ceil(filtered.length / pageSize);
  const currentPage = Math.min(page, Math.max(1, totalPages));
  const rows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const hasFilters = Boolean(query || status || role);

  function clearFilters() {
    setQuery('');
    setStatus('');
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
      <section className="admin-panel is-flush">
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
              setStatus(event.target.value);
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
          </Select>
          <Select
            id="users-sort"
            label={text.sort}
            value={sort}
            onChange={(event) => {
              setSort(event.target.value);
              setPage(1);
            }}
          >
            <option value="name">{text.name}</option>
            <option value="date">{text.submitted}</option>
          </Select>
        </div>
        {rows.length === 0 ? (
          <Empty icon="people" title={text.noResults} action={hasFilters && (
            <Button variant="outline-secondary" onClick={clearFilters}>{adminLayoutText[language].clearFilters}</Button>
          )} />
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table" role="table">
              <caption className="visually-hidden">{text.users}</caption>
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col" className="is-main">{text.name}</th>
                  <th role="columnheader" scope="col">{text.role}</th>
                  <th role="columnheader" scope="col">{text.status}</th>
                  <th role="columnheader" scope="col">{text.submitted}</th>
                  <th role="columnheader" scope="col" className="is-actions">{text.actions}</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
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
                      <span className={`admin-status is-${statusTones[user.status]}`}>{text[user.status]}</span>
                    </td>
                    <td role="cell" data-label={text.submitted}>
                      <span className="admin-muted">{formatDate(user.createdAt.slice(0, 10), language)}</span>
                    </td>
                    <td role="cell" className="is-actions" data-label={text.actions}>
                      <div className="admin-row-actions">
                        <Link className="btn btn-soft" to={`/admin/users/${user.id}/edit`}>
                          <i className="bi bi-pencil" aria-hidden="true" />
                          {text.edit}
                        </Link>
                        <Link className="btn btn-soft" to={`/admin/users/${user.id}/activity`}>
                          <i className="bi bi-activity" aria-hidden="true" />
                          {text.activity}
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {filtered.length > 0 && (
          <Pagination language={language} page={currentPage} pageSize={pageSize} total={filtered.length} onChange={setPage} />
        )}
      </section>
      <Alert variant="info">{text.accessHint}</Alert>
    </AdminLayout>
  );
}
