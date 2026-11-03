import { useState } from 'react';
import {
  Alert,
  Avatar,
  Button,
  Card,
  Icon,
  Input,
  Select,
  StatusBadge,
  Table,
} from '../../components';
import useAdminLanguage from '../../hooks/useAdminLanguage';
import { adminText } from '../../i18n/admin';
import AdminLayout from '../../layouts/AdminLayout';
import { previewUsers } from '../../preview/adminData';
import type { AdminUser, PageProps } from '../../types/admin';

type Props = PageProps & {
  users?: AdminUser[];
  onCreate?: () => void;
  onEdit?: (user: AdminUser) => void;
  onActivity?: (user: AdminUser) => void;
};
const badges = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  suspended: 'Suspended',
} as const;

export default function Users({
  language: providedLanguage,
  onLanguageChange,
  users,
  onCreate,
  onEdit,
  onActivity,
  ...pageProps
}: Props = {}) {
  const { language, setLanguage } = useAdminLanguage(providedLanguage, onLanguageChange);
  const text = adminText[language];
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [role, setRole] = useState('');
  const [sort, setSort] = useState('name');
  const [page, setPage] = useState(1);
  const search = query.trim().toLocaleLowerCase(language);
  const filtered = (users ?? previewUsers).filter(
    (user) =>
      (!status || user.status === status) &&
      (!role || user.role === role) &&
      `${user.name} ${user.email}`.toLocaleLowerCase(language).includes(search),
  );
  filtered.sort((a, b) =>
    sort === 'name'
      ? a.name.localeCompare(b.name, language)
      : b.createdAt.localeCompare(a.createdAt),
  );
  const totalPages = Math.ceil(filtered.length / 5);
  const currentPage = Math.min(page, Math.max(1, totalPages));
  const pageNumbers = [...new Set([1, currentPage - 1, currentPage, currentPage + 1, totalPages])]
    .filter((value) => value >= 1 && value <= totalPages)
    .sort((a, b) => a - b);
  const rows = filtered.slice((currentPage - 1) * 5, currentPage * 5);
  const number = new Intl.NumberFormat(language);
  const showing = text.showing
    .replace('{from}', number.format(rows.length ? (currentPage - 1) * 5 + 1 : 0))
    .replace('{to}', number.format(Math.min(currentPage * 5, filtered.length)))
    .replace('{count}', number.format(filtered.length));

  function actions(user: AdminUser) {
    return (
      <div className="d-flex flex-wrap gap-3">
        <Button variant="link" disabled={!onEdit} onClick={() => onEdit?.(user)}>
          {text.edit}
          <Icon name="arrow" size={13} />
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
      preview={pageProps.preview ?? users === undefined}
      actions={
        <Button disabled={!onCreate} onClick={onCreate}>
          <Icon name="plus" size={15} />
          {text.createUser}
        </Button>
      }
    >
      <Card className="filters-card">
        <div className="row g-3">
          <div className="col-12 col-md-6">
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
          <div className="col-6 col-md-3">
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
          </div>
          <div className="col-6 col-md-3">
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
          </div>
        </div>
      </Card>
      <Card>
        <Table
          caption={text.users}
          rows={rows}
          getRowKey={(user) => user.id}
          emptyMessage={text.noResults}
          mobileRender={(user) => (
            <article className="mobile-record">
              <Avatar name={user.name} size={30} />
              <div className="mobile-record-info">
                <h3>
                  <bdi>{user.name}</bdi>
                </h3>
                <p className="text-secondary">
                  <bdi>{user.email}</bdi>
                </p>
                <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
                  <StatusBadge variant={badges[user.status]}>{text[user.status]}</StatusBadge>
                  <small>{text[user.role]}</small>
                </div>
                {actions(user)}
              </div>
            </article>
          )}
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
            { key: 'email', header: text.email, render: (user) => <bdi>{user.email}</bdi> },
            { key: 'role', header: text.role, render: (user) => text[user.role] },
            {
              key: 'status',
              header: text.status,
              render: (user) => (
                <StatusBadge variant={badges[user.status]}>{text[user.status]}</StatusBadge>
              ),
            },
            { key: 'actions', header: text.actions, render: actions },
          ]}
        />
      </Card>
      <div className="table-footer">
        <span>{showing}</span>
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
        {totalPages > 1 && (
          <nav aria-label={text.users}>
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
              {pageNumbers.map((value, index) => (
                <li className="page-item d-flex gap-1" key={value}>
                  {index > 0 && value - pageNumbers[index - 1] > 1 && (
                    <span className="page-link border-0" aria-hidden="true">
                      …
                    </span>
                  )}
                  <button
                    type="button"
                    className={`page-link ${value === currentPage ? 'active' : ''}`}
                    aria-label={`${text.page} ${number.format(value)}`}
                    aria-current={value === currentPage ? 'page' : undefined}
                    onClick={() => setPage(value)}
                  >
                    {number.format(value)}
                  </button>
                </li>
              ))}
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
