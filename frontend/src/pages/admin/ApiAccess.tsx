import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  Input,
  Select,
  Table,
} from '../../components';
import { apiAccessText } from '../../i18n/admin/apiAccess';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import { useNow, dateKey, formatDate, campusMidnight } from './adminHelpers';
import { apiRequest, useAdminData, type ApiUser } from './adminApi';
import type { ApiKey, ApiScope } from './adminData';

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

export default function ApiAccess(properties: PageProps = {}) {
  const { language: providedLanguage, onLanguageChange, ...page } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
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
      const result: { key: string } = await apiRequest('admin/api-keys', {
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
      <AdminLayout
        activePage="apiAccess"
        {...page}
        language={language}
        onLanguageChange={setLanguage}
        title={text.keyCreated}
      >
        <div style={{ maxWidth: 700 }}>
          <Card>
            <span className="badge text-bg-success">{text.keyCreated}</span>
            <div className="mt-3">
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
            <div className="d-flex flex-wrap gap-2 mt-3">
              <Button variant="outline-secondary" onClick={copy}>
                {text.copy}
              </Button>
              <Button
                onClick={() => {
                  setSecret('');
                  setCopyStatus('');
                }}
              >
                {text.cancel}
              </Button>
            </div>
            <p className="small mt-2 mb-0" role="status">
              {copyStatus ? text[copyStatus] : ''}
            </p>
          </Card>
        </div>
      </AdminLayout>
    );
  }

  if (creating) {
    return (
      <AdminLayout
        activePage="apiAccess"
        {...page}
        language={language}
        onLanguageChange={setLanguage}
        title={text.createKey}
        description={text.apiDescription}
        loading={studentsApi.loading}
        error={studentsApi.error}
        onRetry={studentsApi.reload}
        actionError={actionError}
      >
        <div className="row g-3">
          <div className="col-12 col-lg-8">
            <Card>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void create();
                }}
              >
                <fieldset disabled={busy} className="d-grid gap-3">
                  <Input
                    id="key-name"
                    label={text.keyName}
                    required
                    maxLength={100}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                  <fieldset>
                    <legend className="fs-6">{text.permissions}</legend>
                    <div className="d-grid gap-2">
                      {scopes.map((scope) => (
                        <Checkbox
                          key={scope}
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
                      ))}
                    </div>
                  </fieldset>
                  {needsStudent && (
                    <>
                      <Select
                        id="key-student"
                        label={text.student}
                        value={studentId}
                        onChange={(event) => setStudentId(event.target.value)}
                      >
                        <option value="">{text.chooseStudent}</option>
                        {students.map((user) => (
                          <option key={user.id} value={user.id}>
                            {user.name || user.email} · {user.email}
                          </option>
                        ))}
                      </Select>
                      <p className="small text-secondary mb-0">
                        {students.length ? text.studentHint : text.noStudents}
                      </p>
                    </>
                  )}
                  <Input
                    id="key-expiry"
                    label={text.expires}
                    type="date"
                    required
                    min={today}
                    value={expiresAt}
                    onChange={(event) => setExpiresAt(event.target.value)}
                  />
                  <Alert variant="warning">{text.secretWarning}</Alert>
                  <div className="d-flex flex-wrap gap-2">
                    <Button type="submit" loading={busy} disabled={!canCreate}>
                      {text.createKey}
                    </Button>
                    <Button variant="outline-secondary" onClick={() => setCreating(false)}>
                      {text.cancel}
                    </Button>
                  </div>
                </fieldset>
              </form>
            </Card>
          </div>
          <div className="col-12 col-lg-4">
            <Card>
              <h2 className="h5">{text.apiRules}</h2>
              <p className="small text-secondary mb-0">{text.apiRulesHint}</p>
            </Card>
          </div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      activePage="apiAccess"
      {...page}
      language={language}
      onLanguageChange={setLanguage}
      title={text.apiAccess}
      description={text.apiDescription}
      loading={api.loading}
      error={api.error}
      onRetry={api.reload}
      actionError={actionError}
      actions={
        <Button disabled={busy || api.loading} onClick={() => setCreating(true)}>
          <i className="bi bi-plus-lg" style={{ fontSize: 15 }} aria-hidden="true" />
          {text.createKey}
        </Button>
      }
    >
      <Alert variant="info">{text.apiRulesHint}</Alert>
      <Card>
        <Table
          caption={text.apiAccess}
          rows={keyList}
          getRowKey={(key) => key.id}
          emptyMessage={text.noResults}
          columns={[
            {
              key: 'name',
              header: text.keyName,
              render: (key) => (
                <>
                  <strong>{key.name}</strong>
                </>
              ),
            },
            {
              key: 'scopes',
              header: text.permissions,
              render: (key) =>
                key.scopes.map((scope) => text[scopeLabels[scope]] || scope).join(' · '),
            },
            {
              key: 'expiry',
              header: text.expires,
              render: (key) =>
                key.expiresAt ? formatDate(key.expiresAt, language) : text.noExpiry,
            },
            {
              key: 'lastUsed',
              header: text.lastUsed,
              render: (key) => {
                if (!key.lastUsedAt) return text.never;
                return formatDate(key.lastUsedAt, language);
              },
            },
            {
              key: 'status',
              header: text.status,
              render: (key) => {
                const expired = key.expiresAt !== null && Date.parse(key.expiresAt) <= now;
                let status = text.active;
                if (key.revokedAt) status = text.revoked;
                else if (expired) status = text.expired;
                return (
                  <span
                    className={`badge text-bg-${key.revokedAt || expired ? 'secondary' : 'success'}`}
                  >
                    {status}
                  </span>
                );
              },
            },
            {
              key: 'actions',
              header: text.actions,
              render: (key) => (
                <Button
                  variant="link"
                  disabled={Boolean(key.revokedAt) || busy}
                  onClick={() => {
                    setRevoking(key);
                  }}
                >
                  {text.revokeKey}
                </Button>
              ),
            },
          ]}
        />
      </Card>
      <div className="mt-3">
        <Card>
          <details>
            <summary>{text.apiExamples}</summary>
            <ul className="small mt-3 mb-0" dir="ltr">
              <li>
                <code>GET /campus-api/api/public/rooms</code>
              </li>
              <li>
                <code>GET /campus-api/api/public/rooms/:id</code>
              </li>
              <li>
                <code>POST /campus-api/api/public/rooms</code>
              </li>
              <li>
                <code>PUT /campus-api/api/public/rooms/:id</code>
              </li>
              <li>
                <code>GET /campus-api/api/public/bookings</code>
              </li>
              <li>
                <code>DELETE /campus-api/api/public/bookings/:id</code>
              </li>
              <li>
                <code>DELETE /campus-api/api/public/rooms/:id</code>
              </li>
            </ul>
          </details>
        </Card>
      </div>
      <ConfirmDialog
        open={revoking !== null}
        title={text.revokeKey}
        onCancel={() => setRevoking(null)}
        onConfirm={revoke}
        busy={busy}
        confirmLabel={text.revokeKey}
        cancelLabel={text.cancel}
        closeLabel={text.close}
      >
        <p>{revoking?.name}</p>
        {actionError && (
          <Alert variant="danger" role="alert">
            {actionError}
          </Alert>
        )}
      </ConfirmDialog>
    </AdminLayout>
  );
}
