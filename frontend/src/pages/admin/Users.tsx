import { useState } from 'react';
import { Alert, Button, Card, Input, Select, Table } from '../../components';
import { usersText } from '../../i18n/admin/users';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import type { AdminUser } from './adminData';
import { useAdminData, toAdminUser, type ApiUser } from './adminApi';

type UsersProps = PageProps & {
  users?: AdminUser[];
  onCreate?: () => void;
  onEdit?: (user: AdminUser) => void;
  onActivity?: (user: AdminUser) => void;
};
const statusColors = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  suspended: 'danger',
} as const;

export default function Users(properties: UsersProps = {})
{
  const {
    language: providedLanguage,
    onLanguageChange,
    users,
    onCreate,
    onEdit,
    onActivity,
    ...pageProps
  } = properties;

  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = usersText[language];
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [role, setRole] = useState('');
  const [sort, setSort] = useState('name');
  const [page, setPage] = useState(1);
  const searchText = query.trim().toLocaleLowerCase(language);
  const api = useAdminData<{ users: ApiUser[] }>(users === undefined ? 'admin/users' : '');
  const userList = users ?? api.data?.users.map(toAdminUser) ?? [];

  const filtered = userList.filter((user) =>
  {
    const matchesStatus = status === '' || user.status === status;
    const matchesRole = role === '' || user.role === role;
    const userText = `${user.name} ${user.email}`.toLocaleLowerCase(language);
    const matchesSearch = userText.includes(searchText);

    return matchesStatus && matchesRole && matchesSearch;
  });

  filtered.sort((firstUser, secondUser) =>
  {
    if (sort === 'name') return firstUser.name.localeCompare(secondUser.name, language);

    return secondUser.createdAt.localeCompare(firstUser.createdAt);
  });
  const totalPages = Math.ceil(filtered.length / 5);
  const currentPage = Math.min(page, Math.max(1, totalPages));
  const rows = filtered.slice((currentPage - 1) * 5, currentPage * 5);
  const number = new Intl.NumberFormat(language);
  let firstResult = 0;
  if (rows.length > 0) firstResult = (currentPage - 1) * 5 + 1;

  const showing = text.showing
    .replace('{from}', number.format(firstResult))
    .replace('{to}', number.format(Math.min(currentPage * 5, filtered.length)))
    .replace('{count}', number.format(filtered.length));

  function actions(user: AdminUser)
  {
    return (
      <div className="d-flex flex-wrap gap-3">
        <Button variant="link" disabled={!onEdit} onClick={() => onEdit?.(user)}>
          {text.edit}
          <i className="bi bi-arrow-right" style={{ fontSize: 13 }} aria-hidden="true" />
        </Button>
        {onActivity && (
          <Button variant="link" onClick={() => onActivity(user)}>
            {text.activity}
          </Button>
        )}
      </div>
    );
  }

  return (
    <AdminLayout
      activePage="users"
      {...pageProps}
      language={language}
      onLanguageChange={setLanguage}
      title={text.users}
      description={text.usersDescription}
      preview={false}
      loading={pageProps.loading || api.loading}
      error={pageProps.error || api.error}
      onRetry={api.reload}
      actions={
        <Button disabled={!onCreate} onClick={onCreate}>
          <i className="bi bi-plus-lg" style={{ fontSize: 15 }} aria-hidden="true" />
          {text.createUser}
        </Button>
      }
    >
      <Card className="filters-card">
        <div className="row g-3">
          <div className="col-12 col-lg-6">
            <Input
              id="users-search"
              type="search"
              label={text.search}
              placeholder={text.searchHint}
              value={query}
              onChange={(event) =>
              {
                setQuery(event.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="col-12 col-md-6 col-lg-3">
            <Select
              id="users-status"
              label={text.status}
              value={status}
              onChange={(event) =>
              {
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
          </div>
          <div className="col-12 col-md-6 col-lg-3">
            <Select
              id="users-role"
              label={text.role}
              value={role}
              onChange={(event) =>
              {
                setRole(event.target.value);
                setPage(1);
              }}
            >
              <option value="">{text.allRoles}</option>
              <option value="student">{text.student}</option>
              <option value="admin">{text.admin}</option>
            </Select>
          </div>
        </div>
      </Card>
      <Card>
        <Table
          caption={text.users}
          rows={rows}
          getRowKey={(user) => user.id}
          emptyMessage={text.noResults}
          columns={[
            {
              key: 'name',
              header: text.name,
              render: (user) => (
                <strong>
                  <bdi>{user.name}</bdi>
                </strong>
              ),
            },
            {
              key: 'email',
              header: text.email,
              render: (user) => <bdi>{user.email}</bdi>,
            },
            {
              key: 'role',
              header: text.role,
              render: (user) => text[user.role],
            },
            {
              key: 'status',
              header: text.status,
              render: (user) => (
                <span className={`badge text-bg-${statusColors[user.status]}`}>
                  {text[user.status]}
                </span>
              ),
            },
            {
              key: 'actions',
              header: text.actions,
              render: actions,
            },
          ]}
        />
      </Card>
      <div className="table-footer">
        <span>{showing}</span>
        <Select
          id="users-sort"
          label={text.sort}
          value={sort}
          onChange={(event) =>
          {
            setSort(event.target.value);
            setPage(1);
          }}
        >
          <option value="name">{text.name}</option>
          <option value="date">{text.submitted}</option>
        </Select>
        {totalPages > 1 && (
          <nav aria-label={text.page}>
            <ul className="pagination flex-wrap gap-1 mb-0">
              <li className="page-item">
                <button
                  type="button"
                  className="page-link"
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  {text.previous}
                </button>
              </li>
              <li className="page-item">
                <span className="page-link">
                  {text.page} {number.format(currentPage)} / {number.format(totalPages)}
                </span>
              </li>
              <li className="page-item">
                <button
                  type="button"
                  className="page-link"
                  disabled={currentPage === totalPages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  {text.next}
                </button>
              </li>
            </ul>
          </nav>
        )}
      </div>
      <div className="mt-3">
        <Alert variant="info">{text.accessHint}</Alert>
      </div>
    </AdminLayout>
  );
}
