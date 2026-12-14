import { useState, type FormEvent } from 'react';
import { Alert, Button, Card, Checkbox, ConfirmDialog, Input, StatusBadge, TableCell, TableRow } from '../../../components';
import { apiKeysPath, createApiKey, revokeApiKey, type ApiKey, type ApiScope } from '../../../api/admin/apiKeys';
import { apiUrl } from '../../../api/http';
import { apiAccessText } from '../../../language/translations/admin/apiAccess';
import { campusMidnight, campusDate as dateKey } from '../../../campusTime';
import { errorCode, errorText, formatDate, useNow } from '../adminHelpers';
import ContentPage, { type PageProps } from '../components/ContentPage';
import TablePage from '../components/TablePage';
import { useAdminData } from '../useAdminData';

const allScopes: ApiScope[] = ['rooms:read', 'rooms:write'];
const scopeLabels = {
  'rooms:read': 'roomRead',
  'rooms:write': 'roomWrite',
} as const;

export default function ApiAccess({ language }: PageProps) {
  const text = apiAccessText[language];
  const now = useNow();
  const today = dateKey(new Date(now).toISOString());
  const apiBaseUrl = window.location.origin + apiUrl('api/public');

  const apiKeysRequest = useAdminData<{ keys: ApiKey[] }>(apiKeysPath);
  const apiKeys = apiKeysRequest.data?.keys ?? [];

  const [isCreating, setIsCreating] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyExpiry, setNewKeyExpiry] = useState('');
  const [newKeyScopes, setNewKeyScopes] = useState<ApiScope[]>(['rooms:read']);
  const [createdSecret, setCreatedSecret] = useState('');
  const [copyResult, setCopyResult] = useState<'' | 'copied' | 'copyFailed'>('');
  const [keyToRevoke, setKeyToRevoke] = useState<ApiKey | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const canCreate = Boolean(newKeyName.trim() && newKeyScopes.length && newKeyExpiry && newKeyExpiry >= today);

  function openCreateForm() {
    setIsCreating(true);
  }

  function closeCreateForm() {
    setIsCreating(false);
  }

  function submitForm(event: FormEvent) {
    event.preventDefault();
    void createKey();
  }

  function toggleScope(scope: ApiScope, isChecked: boolean) {
    setNewKeyScopes(isChecked ? [...newKeyScopes, scope] : newKeyScopes.filter((value) => value !== scope));
  }

  async function createKey() {
    if (isBusy || !canCreate) return;
    setIsBusy(true);
    setActionError('');
    try {
      const created = await createApiKey({
        name: newKeyName.trim(),
        scopes: newKeyScopes,
        expiresAt: campusMidnight(newKeyExpiry, 1),
      });
      apiKeysRequest.reload();
      setCreatedSecret(created.key);
      setCopyResult('');
      setIsCreating(false);
      setNewKeyName('');
      setNewKeyExpiry('');
      setNewKeyScopes(['rooms:read']);
    } catch (error) {
      setActionError(errorCode(error, text.actionError));
    } finally {
      setIsBusy(false);
    }
  }

  async function revokeKey() {
    if (isBusy || !keyToRevoke) return;
    setIsBusy(true);
    setActionError('');
    try {
      await revokeApiKey(keyToRevoke.id);
      apiKeysRequest.reload();
      setKeyToRevoke(null);
    } catch (error) {
      setActionError(errorCode(error, text.actionError));
    } finally {
      setIsBusy(false);
    }
  }

  async function copySecret() {
    try {
      await navigator.clipboard.writeText(createdSecret);
      setCopyResult('copied');
    } catch {
      setCopyResult('copyFailed');
    }
  }

  function closeSecret() {
    setCreatedSecret('');
    setCopyResult('');
  }

  function showCreateButton() {
    return (
      <Button disabled={isBusy || apiKeysRequest.isFirstLoad} onClick={openCreateForm}>
        <i className="bi bi-plus-lg" aria-hidden="true" />
        {text.createKey}
      </Button>
    );
  }

  function showDocumentation() {
    return (
      <div className="w-100">
        <h2>{text.documentation}</h2>
        <p>{text.authHint}</p>
        <pre className="bg-body-tertiary p-3 rounded" dir="ltr">
          <code>{`curl '${apiBaseUrl}/rooms' \\
  -H 'Authorization: Bearer YOUR_API_KEY'`}</code>
        </pre>
        <a className="btn btn-outline-primary" href={apiUrl('api/docs') + '#/public-api'} target="_blank" rel="noreferrer">
          {text.openSwagger}
        </a>
        <p className="form-text mb-0">{text.swaggerHint}</p>

      </div>
    );
  }

  function showRevokeDialog() {
    return (
      <ConfirmDialog
        open={keyToRevoke !== null}
        title={text.revokeKey}
        onCancel={() => setKeyToRevoke(null)}
        onConfirm={revokeKey}
        busy={isBusy}
        error={errorText(actionError, language)}
        confirmLabel={text.revokeKey}
        cancelLabel={text.cancel}
        closeLabel={text.close}
      >
        <p>
          <strong><bdi>{keyToRevoke?.name}</bdi></strong>
        </p>
      </ConfirmDialog>
    );
  }

  function showKeyRow(apiKey: ApiKey) {
    const isExpired = apiKey.expiresAt !== null && Date.parse(apiKey.expiresAt) <= now;
    let statusLabel = text.active;
    if (apiKey.revokedAt) statusLabel = text.revoked;
    else if (isExpired) statusLabel = text.expired;
    return (
      <TableRow key={apiKey.id}>
        <TableCell label={text.keyName} kind="main">
          <div className="d-flex align-items-center gap-3 text-break">
            <span className="bookit-tile">
              <i className="bi bi-key" aria-hidden="true" />
            </span>
            <span className="d-grid">
              <strong><bdi>{apiKey.name}</bdi></strong>
            </span>
          </div>
        </TableCell>
        <TableCell label={text.permissions}>
          <ul className="d-flex flex-wrap gap-2 list-unstyled p-0 m-0" role="list">
            {apiKey.scopes.map((scope) => (
              <li className="badge bg-secondary-subtle text-secondary-emphasis" key={scope}>{text[scopeLabels[scope]] || scope}</li>
            ))}
          </ul>
        </TableCell>
        <TableCell label={text.expires}>
          {apiKey.expiresAt ? formatDate(apiKey.expiresAt, language) : text.noExpiry}
        </TableCell>
        <TableCell label={text.lastUsed}>
          {apiKey.lastUsedAt ? formatDate(apiKey.lastUsedAt, language) : text.never}
        </TableCell>
        <TableCell label={text.status}>
          <StatusBadge tone={apiKey.revokedAt || isExpired ? 'secondary' : 'success'}>{statusLabel}</StatusBadge>
        </TableCell>
        <TableCell label={text.actions} kind="actions">
          <div className="admin-row-actions d-flex gap-2">
            <Button
              variant="outline-danger"
              disabled={Boolean(apiKey.revokedAt) || isBusy}
              onClick={() => setKeyToRevoke(apiKey)}
            >
              {text.revokeKey}
            </Button>
          </div>
        </TableCell>
      </TableRow>
    );
  }

  function showSecret() {
    return (
      <ContentPage language={language} activePage="apiAccess" title={text.keyCreated}>
        <Card>
          <div className="admin-form d-grid gap-4">
            <Alert variant="warning">{text.secretWarning}</Alert>
            <Input id="key-secret" label={text.secret} value={createdSecret} readOnly dir="ltr" onFocus={(event) => event.target.select()} />
            <div className="admin-form-actions d-flex flex-wrap gap-3">
              <Button onClick={copySecret}>
                <i className={copyResult === 'copied' ? 'bi bi-check-lg' : 'bi bi-copy'} aria-hidden="true" />
                {text.copy}
              </Button>
              <Button variant="outline-secondary" onClick={closeSecret}>{text.cancel}</Button>
            </div>
            <p className="m-0 small text-body-secondary" role="status">{copyResult ? text[copyResult] : ''}</p>
          </div>
        </Card>
      </ContentPage>
    );
  }

  function showCreateForm() {
    return (
      <ContentPage
        language={language}
        activePage="apiAccess"
        title={text.createKey}
        actionError={actionError}
      >
        <Card>
          <form
            onSubmit={submitForm}
          >
            <fieldset disabled={isBusy} className="admin-form d-grid gap-4">
              <div className="admin-fields">
                <Input
                  id="key-name"
                  label={text.keyName}
                  required
                  maxLength={100}
                  value={newKeyName}
                  onChange={(event) => setNewKeyName(event.target.value)}
                />
                <Input
                  id="key-expiry"
                  label={text.expires}
                  type="date"
                  required
                  min={today}
                  value={newKeyExpiry}
                  onChange={(event) => setNewKeyExpiry(event.target.value)}
                />
              </div>
              <fieldset className="m-0 p-0 border-0">
                <legend className="fs-6 fw-semibold mb-3">{text.permissions}</legend>
                <div className="admin-checks">
                  {allScopes.map((scope) => (
                    <Checkbox
                      key={scope}
                      id={`scope-${scope}`}
                      label={text[scopeLabels[scope]]}
                      checked={newKeyScopes.includes(scope)}
                      onChange={(event) => toggleScope(scope, event.target.checked)}
                    />
                  ))}
                </div>
              </fieldset>
              <Alert variant="warning">{text.secretWarning}</Alert>
              <div className="admin-form-actions d-flex flex-wrap gap-3">
                <Button type="submit" loading={isBusy} disabled={!canCreate}>{text.createKey}</Button>
                <Button variant="outline-secondary" onClick={closeCreateForm}>{text.cancel}</Button>
              </div>
            </fieldset>
          </form>
        </Card>
        <Card title={text.apiRules}>
          <p className="m-0 small text-body-secondary">{text.apiRulesHint}</p>
        </Card>
      </ContentPage>
    );
  }

  if (createdSecret) return showSecret();

  if (isCreating) return showCreateForm();

  return (
    <TablePage
      language={language}
      activePage="apiAccess"
      title={text.apiAccess}
      loading={apiKeysRequest.isFirstLoad}
      error={apiKeysRequest.error}
      onRetry={apiKeysRequest.reload}
      actionError={actionError}
      actions={showCreateButton()}
      columns={[
        { label: text.keyName, className: 'is-main' },
        { label: text.permissions },
        { label: text.expires },
        { label: text.lastUsed },
        { label: text.status },
        { label: text.actions, className: 'is-actions' },
      ]}
      isEmpty={apiKeys.length === 0}
      emptyIcon="key"
      emptyTitle={text.noResults}
      footer={showDocumentation()}
      dialogs={showRevokeDialog()}
    >
      {apiKeys.map((apiKey) => showKeyRow(apiKey))}
    </TablePage>
  );
}
