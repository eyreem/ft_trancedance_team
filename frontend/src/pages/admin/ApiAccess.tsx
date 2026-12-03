import { useState } from 'react';
import { Alert, Button, Checkbox, Input, Select } from '../../components';
import { apiAccessText } from '../../i18n/admin/apiAccess';
import { apiRequest, useAdminData, type ApiUser } from './adminApi';
import type { ApiKey, ApiScope } from './adminData';
import { useNow, dateKey, formatDate, campusMidnight } from './adminHelpers';
import AdminLayout, { type PageProps } from './AdminLayout';
import Dialog from './ui/Dialog';
import Empty from './ui/Empty';
import Panel from './ui/Panel';

const scopeLabels = {
  'rooms:read': 'roomRead',
  'rooms:write': 'roomWrite',
  'bookings:read': 'bookingRead',
  'bookings:write': 'bookingWrite',
  'analytics:read': 'analyticsRead',
  'users:read': 'usersRead',
  'notifications:read': 'notificationsRead',
} as const;
const scopes: ApiScope[] = ['rooms:read', 'rooms:write', 'bookings:read', 'bookings:write'];

const endpoints = [
  ['GET', '/campus-api/api/public/rooms'],
  ['GET', '/campus-api/api/public/rooms/:id'],
  ['POST', '/campus-api/api/public/rooms'],
  ['PUT', '/campus-api/api/public/rooms/:id'],
  ['GET', '/campus-api/api/public/bookings'],
  ['DELETE', '/campus-api/api/public/bookings/:id'],
  ['DELETE', '/campus-api/api/public/rooms/:id'],
];

export default function ApiAccess({ language }: PageProps) {
  const text = apiAccessText[language];
  const now = useNow();
  const today = dateKey(new Date(now).toISOString());
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [permissions, setPermissions] = useState<ApiScope[]>(['rooms:read']);
  const [studentId, setStudentId] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [secret, setSecret] = useState('');
  const [copyStatus, setCopyStatus] = useState<'' | 'copied' | 'copyFailed'>('');
  const [revoking, setRevoking] = useState<ApiKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const api = useAdminData<{ keys: ApiKey[] }>('admin/api-keys');
  const keyList = api.data?.keys ?? [];
  const needsStudent = permissions.some((scope) => scope.startsWith('bookings:'));
  const studentsApi = useAdminData<{ users: ApiUser[] }>(
    creating && needsStudent ? 'admin/users' : '',
  );
  const students = (studentsApi.data?.users ?? []).filter(
    (user) => user.role === 'STUDENT' && user.status === 'APPROVED',
  );
  const canCreate = Boolean(
    name.trim() &&
    permissions.length &&
    expiresAt &&
    expiresAt >= today &&
    (!needsStudent || students.some((user) => user.id === studentId)),
  );

  async function create() {
    if (busy || !canCreate) return;
    setBusy(true);
    setActionError('');
    try {
      const result = await apiRequest<{ key: string }>('admin/api-keys', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          scopes: permissions,
          expiresAt: campusMidnight(expiresAt, 1),
          ...(needsStudent ? { userId: studentId } : {}),
        }),
      });
      api.reload();
      setCreating(false);
      setSecret(result.key);
      setCopyStatus('');
      setName('');
      setStudentId('');
      setExpiresAt('');
      setPermissions(['rooms:read']);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : text.actionError);
    } finally {
      setBusy(false);
    }
  }

  async function revoke() {
    if (busy || !revoking) return;
    setBusy(true);
    setActionError('');
    try {
      await apiRequest(`admin/api-keys/${revoking.id}`, { method: 'DELETE' });
      api.reload();
      setRevoking(null);

    } catch (error) {
      setActionError(error instanceof Error ? error.message : text.actionError);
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

  if (secret) {
    return (
      <AdminLayout language={language} activePage="apiAccess" title={text.keyCreated}>
        <Panel className="admin-narrow">
          <div className="admin-form">
            <div className="admin-done">
              <span className="admin-tile is-success"><i className="bi bi-check-lg" aria-hidden="true" /></span>
              <Alert variant="warning">{text.secretWarning}</Alert>
            </div>
            <Input
              id="key-secret"
              label={text.secret}
              value={secret}
              readOnly
              dir="ltr"
              onFocus={(event) => event.target.select()}
            />
            <div className="admin-form-actions">
              <Button onClick={copy}>
                <i className={copyStatus === 'copied' ? 'bi bi-check-lg' : 'bi bi-copy'} aria-hidden="true" />
                {text.copy}
              </Button>
              <Button
                variant="outline-secondary"
                onClick={() => {
                  setSecret('');
                  setCopyStatus('');
                }}
              >
                {text.cancel}
              </Button>
            </div>
            <p className="admin-muted" role="status">
              {copyStatus ? text[copyStatus] : ''}
            </p>
          </div>
        </Panel>
      </AdminLayout>
    );
  }

  if (creating) {
    return (
      <AdminLayout
        language={language}
        activePage="apiAccess"
        title={text.createKey}
        description={text.apiDescription}
        error={studentsApi.error}
        onRetry={studentsApi.reload}
        actionError={actionError}
      >
        <div className="admin-split is-form">
          <Panel>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void create();
              }}
            >
              <fieldset disabled={busy} className="admin-form">
                <div className="admin-fields">
                  <Input
                    id="key-name"
                    label={text.keyName}
                    required
                    maxLength={100}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                  <Input
                    id="key-expiry"
                    label={text.expires}
                    type="date"
                    required
                    min={today}
                    value={expiresAt}
                    onChange={(event) => setExpiresAt(event.target.value)}
                  />
                </div>
                <fieldset className="admin-equipment">
                  <legend>{text.permissions}</legend>
                  <div className="admin-checks">
                    {scopes.map((scope) => (
                      <div className="admin-check" key={scope}>
                        <Checkbox
                          id={`scope-${scope}`}
                          label={text[scopeLabels[scope]]}
                          checked={permissions.includes(scope)}
                          onChange={(event) =>
                            setPermissions(
                              event.target.checked
                                ? [...permissions, scope]
                                : permissions.filter((value) => value !== scope),
                            )
                          }
                        />
                      </div>
                    ))}
                  </div>
                </fieldset>
                {needsStudent && (
                  <div>
                    <Select
                      id="key-student"
                      label={text.student}
                      value={studentId}
                      disabled={studentsApi.loading && !studentsApi.data}
                      onChange={(event) => setStudentId(event.target.value)}
                    >
                      <option value="">{text.chooseStudent}</option>
                      {students.map((user) => (
                        <option key={user.id} value={user.id}>
                          {user.name || user.email} · {user.email}
                        </option>
                      ))}
                    </Select>
                    <p className="form-text">
                      {students.length || !studentsApi.data ? text.studentHint : text.noStudents}
                    </p>
                  </div>
                )}
                <Alert variant="warning">{text.secretWarning}</Alert>
                <div className="admin-form-actions">
                  <Button type="submit" loading={busy} disabled={!canCreate}>{text.createKey}</Button>
                  <Button variant="outline-secondary" onClick={() => setCreating(false)}>{text.cancel}</Button>
                </div>
              </fieldset>
            </form>
          </Panel>
          <Panel title={text.apiRules}>
            <p className="admin-muted">{text.apiRulesHint}</p>
          </Panel>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      language={language}
      activePage="apiAccess"
      title={text.apiAccess}
      description={text.apiDescription}
      loading={api.loading && !api.data}
      error={api.error}
      onRetry={api.reload}
      actionError={actionError}
      actions={
        <Button disabled={busy || (api.loading && !api.data)} onClick={() => setCreating(true)}>
          <i className="bi bi-plus-lg" aria-hidden="true" />
          {text.createKey}
        </Button>
      }
    >
      <Panel flush>
        {keyList.length === 0 ? (
          <Empty icon="key" title={text.noResults} />
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table" role="table">
              <caption className="visually-hidden">{text.apiAccess}</caption>
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col" className="is-main">{text.keyName}</th>
                  <th role="columnheader" scope="col">{text.permissions}</th>
                  <th role="columnheader" scope="col">{text.expires}</th>
                  <th role="columnheader" scope="col">{text.lastUsed}</th>
                  <th role="columnheader" scope="col">{text.status}</th>
                  <th role="columnheader" scope="col" className="is-actions">{text.actions}</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {keyList.map((key) => {
                  const expired = key.expiresAt !== null && Date.parse(key.expiresAt) <= now;
                  let status = text.active;
                  if (key.revokedAt) status = text.revoked;
                  else if (expired) status = text.expired;
                  return (
                    <tr key={key.id} role="row">
                      <td role="cell" className="is-main" data-label={text.keyName}>
                        <div className="admin-person">
                          <span className="admin-tile"><i className="bi bi-key" aria-hidden="true" /></span>
                          <span><strong><bdi>{key.name}</bdi></strong></span>
                        </div>
                      </td>
                      <td role="cell" data-label={text.permissions}>
                        <ul className="admin-tags" role="list">
                          {key.scopes.map((scope) => <li key={scope}>{text[scopeLabels[scope]] || scope}</li>)}
                        </ul>
                      </td>
                      <td role="cell" data-label={text.expires}>{key.expiresAt ? formatDate(key.expiresAt, language) : text.noExpiry}</td>
                      <td role="cell" data-label={text.lastUsed}>{key.lastUsedAt ? formatDate(key.lastUsedAt, language) : text.never}</td>
                      <td role="cell" data-label={text.status}><span className={`admin-status is-${key.revokedAt || expired ? 'neutral' : 'success'}`}>{status}</span></td>
                      <td role="cell" className="is-actions" data-label={text.actions}>
                        <div className="admin-row-actions">
                          <Button
                            variant="outline-secondary"
                            className="admin-btn-danger"
                            disabled={Boolean(key.revokedAt) || busy}
                            onClick={() => {
                              setRevoking(key);
                            }}
                          >
                            {text.revokeKey}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Panel flush>
        <details className="admin-details">
          <summary>
            {text.apiExamples}
            <i className="bi bi-chevron-down" aria-hidden="true" />
          </summary>
          <ul className="admin-endpoints" role="list" dir="ltr">
            {endpoints.map(([method, path]) => (
              <li key={method + path}>
                <code>
                  <span className={method === 'DELETE' ? 'admin-method is-danger' : 'admin-method'}>{method}</span>{' '}
                  {path}
                </code>
              </li>
            ))}
          </ul>
        </details>
      </Panel>
      <Alert variant="info">{text.apiRulesHint}</Alert>
      <Dialog
        language={language}
        open={revoking !== null}
        title={text.revokeKey}
        onCancel={() => setRevoking(null)}
        onConfirm={revoke}
        busy={busy}
        error={actionError}
        confirmLabel={text.revokeKey}
        cancelLabel={text.cancel}
        closeLabel={text.close}
      >
        <p><strong><bdi>{revoking?.name}</bdi></strong></p>
      </Dialog>
    </AdminLayout>
  );
}
