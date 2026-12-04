import { apiErrorMessage } from '../../i18n/apiErrors';
import { useState } from 'react';
import { Alert, Button, Checkbox, Input, Select } from '../../components';
import { apiAccessText } from '../../i18n/admin/apiAccess';
import { apiRequest, useAdminData, type ApiUser } from './adminApi';
import type { ApiKey, ApiScope } from './adminData';
import { useNow, dateKey, formatDate, campusMidnight } from './adminHelpers';
import AdminLayout, { type PageProps } from './AdminLayout';
import ConfirmDialog from '../../components/ConfirmDialog';
import EmptyState from '../../components/EmptyState';
import Card from '../../components/Card';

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
  ['GET', '/rooms', 'rooms:read'],
  ['GET', '/rooms/search', 'rooms:read'],
  ['GET', '/rooms/:id', 'rooms:read'],
  ['GET', '/booking-policy', 'rooms:read'],
  ['POST', '/rooms', 'rooms:write'],
  ['PATCH', '/rooms/:id', 'rooms:write'],
  ['PUT', '/rooms/:id', 'rooms:write'],
  ['DELETE', '/rooms/:id', 'rooms:write'],
  ['GET', '/rooms/:id/availability?date=YYYY-MM-DD', 'bookings:read'],
  ['GET', '/bookings', 'bookings:read'],
  ['GET', '/bookings/usage', 'bookings:read'],
  ['GET', '/bookings/:id', 'bookings:read'],
  ['POST', '/bookings', 'bookings:write'],
  ['DELETE', '/bookings/:id', 'bookings:write'],
];

export default function ApiAccess({ language }: PageProps) {
  const text = apiAccessText[language];
  const baseUrl = `${window.location.origin}/campus-api/api/public`;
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
        <Card className="admin-narrow">
          <div className="admin-form">
            <div className="admin-done">
              <span className="bookit-tile is-success"><i className="bi bi-check-lg" aria-hidden="true" /></span>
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
        </Card>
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
          <Card>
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
          </Card>
          <Card title={text.apiRules}>
            <p className="admin-muted">{text.apiRulesHint}</p>
          </Card>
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
      <Card flush>
        {keyList.length === 0 ? (
          <EmptyState icon="key" title={text.noResults} />
        ) : (
          <div className="bookit-table-wrap">
            <table className="bookit-table" role="table">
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
                          <span className="bookit-tile"><i className="bi bi-key" aria-hidden="true" /></span>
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
                      <td role="cell" data-label={text.status}><span className={`badge bookit-status text-bg-${key.revokedAt || expired ? 'secondary' : 'success'}`}>{status}</span></td>
                      <td role="cell" className="is-actions" data-label={text.actions}>
                        <div className="admin-row-actions">
                          <Button
                            variant="outline-danger"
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
      </Card>
      <Card title={text.documentation}>
        <p>{text.authHint}</p>
        <pre className="bg-body-tertiary p-3 rounded" dir="ltr"><code>{`curl '${baseUrl}/rooms' \\
  -H 'Authorization: Bearer YOUR_API_KEY'`}</code></pre>
        <a className="btn btn-outline-primary" href="/campus-api/api/docs#/public-api" target="_blank" rel="noreferrer">
          {text.openSwagger}
        </a>
        <p className="form-text mb-0">{text.swaggerHint}</p>
      </Card>
      <Card flush>
        <details className="admin-details">
          <summary>
            {text.apiExamples}
            <i className="bi bi-chevron-down" aria-hidden="true" />
          </summary>
          <ul className="admin-endpoints" role="list" dir="ltr">
            {endpoints.map(([method, path, scope]) => (
              <li key={method + path}>
                <code className="text-break">
                  <span className={method === 'DELETE' ? 'admin-method is-danger' : 'admin-method'}>{method}</span>{' '}
                  /campus-api/api/public{path}
                </code>
                <small className="d-block text-secondary mt-1">{scope}</small>
              </li>
            ))}
          </ul>
        </details>
      </Card>
      <Card title={text.requestExamples}>
        <details>
          <summary dir="ltr">{text.roomExample}</summary>
          <p className="form-text">{text.roomHint}</p>
          <pre className="bg-body-tertiary p-3 rounded" dir="ltr"><code>{JSON.stringify({
            name: 'Meeting Room A', type: 'meeting', capacity: 6,
            location: 'First floor', active: true, equipment: ['wifi', 'power'],
            availableHours: [8, 9, 10, 14, 15],
          }, null, 2)}</code></pre>
        </details>
        <details className="mt-3">
          <summary dir="ltr">{text.bookingExample}</summary>
          <p className="form-text">{text.bookingHint}</p>
          <pre className="bg-body-tertiary p-3 rounded" dir="ltr"><code>{JSON.stringify({
            roomId: 'ROOM_ID', startTime: 'SLOT_START_TIME',
          }, null, 2)}</code></pre>
        </details>
        <p className="form-text mt-3 mb-0">{text.errorsHint}</p>
      </Card>
      <Alert variant="info">{text.apiRulesHint}</Alert>
      <ConfirmDialog
        open={revoking !== null}
        title={text.revokeKey}
        onCancel={() => setRevoking(null)}
        onConfirm={revoke}
        busy={busy}
        error={apiErrorMessage(actionError, language) || actionError}
        confirmLabel={text.revokeKey}
        cancelLabel={text.cancel}
        closeLabel={text.close}
      >
        <p><strong><bdi>{revoking?.name}</bdi></strong></p>
      </ConfirmDialog>
    </AdminLayout>
  );
}
