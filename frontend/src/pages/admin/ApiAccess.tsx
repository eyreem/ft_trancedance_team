import { useState } from 'react';
import { Alert, Button, Card, Checkbox, ConfirmDialog, Input, Table } from '../../components';
import { apiAccessText } from '../../i18n/admin/apiAccess';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import { useNow, dateKey, formatDate, campusMidnight } from './adminHelpers';
import { apiRequest, useAdminData } from './adminApi';
import type { ApiKey, ApiKeyInput, ApiScope, CreatedApiKey } from './adminData';

type ApiAccessProps = PageProps & {
  keys?: ApiKey[];
  onCreate?: (values: ApiKeyInput) => CreatedApiKey | Promise<CreatedApiKey>;
  onRevoke?: (key: ApiKey) => void | Promise<void>;
};
const scopeLabels = {
  'rooms:read': 'roomRead',
  'rooms:write': 'roomWrite',
  'bookings:read': 'bookingRead',
  'bookings:write': 'bookingWrite',
  'analytics:read': 'analyticsRead',
  'users:read': 'usersRead',
  'notifications:read': 'notificationsRead',
} as const;
const scopes: ApiScope[] = ['rooms:read', 'rooms:write', 'bookings:read', 'bookings:write', 'analytics:read', 'users:read', 'notifications:read'];

export default function ApiAccess(properties: ApiAccessProps = {})
{
  const {
    language: providedLanguage,
    onLanguageChange,
    keys,
    onCreate,
    onRevoke,
    ...page
  } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = apiAccessText[language];
  const now = useNow();
  const today = dateKey(new Date(now).toISOString());
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [permissions, setPermissions] = useState<ApiScope[]>(['rooms:read']);
  const [expiresAt, setExpiresAt] = useState('');
  const [secret, setSecret] = useState('');
  const [copyStatus, setCopyStatus] = useState<'' | 'copied' | 'copyFailed'>('');
  const [revoking, setRevoking] = useState<ApiKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const api = useAdminData<{ keys: ApiKey[] }>(keys === undefined ? 'admin/api-keys' : '');
  const preview = false;
  const keyList = keys ?? api.data?.keys ?? [];
  const canCreate = Boolean(name.trim() && permissions.length && expiresAt && expiresAt >= today);

  async function create()
  {
    if (busy || !canCreate) return;
    setBusy(true);
    setActionError('');
    try {
      let result: CreatedApiKey;
      if (onCreate) result = await onCreate({ name: name.trim(), scopes: permissions, expiresAt });
      else {
        const { key, ...record } = await apiRequest('admin/api-keys', {
          method: 'POST', body: JSON.stringify({
            name: name.trim(), scopes: permissions, expiresAt: campusMidnight(expiresAt, 1),
          }),
        });
        result = { secret: key, record };
        api.reload();
      }
      if (!result.secret) {
        throw new Error('Missing API key');
      }
      setCreating(false);
      setSecret(result.secret);
      setCopyStatus('');
      setName('');
      setExpiresAt('');
      setPermissions(['rooms:read']);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : text.actionError);
    } finally {
      setBusy(false);
    }
  }

  async function revoke()
  {
    if (busy || !revoking) return;
    setBusy(true);
    setActionError('');
    try {
      if (onRevoke) await onRevoke(revoking);
      else await apiRequest(`admin/api-keys/${revoking.id}`, { method: 'DELETE' });
      api.reload();
      setRevoking(null);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : text.actionError);
    } finally {
      setBusy(false);
    }
  }

  async function copy()
  {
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
        preview={preview}
      >
        <div style={{ maxWidth: 700 }}>
          <Card>
            <span className="badge text-bg-success">{text.keyCreated}</span>
            <div className="mt-3">
              <Alert variant="warning">{text.secretWarning}</Alert>
            </div>
            {preview && <Alert variant="info">{text.demoKeyWarning}</Alert>}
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
                onClick={() =>
                {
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
        preview={preview}
        actionError={actionError}
      >
        <div className="row g-3">
          <div className="col-12 col-lg-8">
            <Card>
              <form
                onSubmit={(event) =>
                {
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
      preview={preview}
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
                  <p className="small mb-0">
                    <code dir="ltr">{key.id}</code>
                  </p>
                </>
              ),
            },
            {
              key: 'scopes',
              header: text.permissions,
              render: (key) => key.scopes.map((scope) => text[scopeLabels[scope]]).join(' · '),
            },
            {
              key: 'expiry',
              header: text.expires,
              render: (key) => key.expiresAt ? formatDate(key.expiresAt, language) : text.noExpiry,
            },
            {
              key: 'lastUsed',
              header: text.lastUsed,
              render: (key) =>
              {
                if (!key.lastUsedAt) return text.never;
                return formatDate(key.lastUsedAt, language);
              },
            },
            {
              key: 'status',
              header: text.status,
              render: (key) =>
              {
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
                  onClick={() =>
                  {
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
                <code>GET /campus-api/api/public/bookings</code>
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
