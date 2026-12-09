import { Alert, Button, Card, Checkbox, ConfirmDialog, EmptyState, Input, StatusBadge, Table } from '../../../components';
import { apiUrl } from '../../../api/http';
import { apiErrorMessage } from '../../../i18n/apiErrors';
import { formatDate } from '../adminHelpers';
import AdminLayout, { type PageProps } from '../AdminLayout';
import { useApiAccess } from './useApiAccess';

const scopeLabels = {
  'rooms:read': 'roomRead',
  'rooms:write': 'roomWrite',
} as const;

export default function ApiAccess({ language }: PageProps) {
  const page = useApiAccess(language);
  const { text } = page;

  if (page.secret) {
    return (
      <AdminLayout language={language} activePage="apiAccess" title={text.keyCreated}>
        <Card className="admin-narrow">
          <div className="admin-form">
            <div className="admin-done">
              <span className="bookit-tile is-success">
                <i className="bi bi-check-lg" aria-hidden="true" />
              </span>
              <Alert variant="warning">{text.secretWarning}</Alert>
            </div>
            <Input id="key-secret" label={text.secret} value={page.secret} readOnly dir="ltr" onFocus={(event) => event.target.select()} />
            <div className="admin-form-actions">
              <Button onClick={page.copy}>
                <i className={page.copyStatus === 'copied' ? 'bi bi-check-lg' : 'bi bi-copy'} aria-hidden="true" />
                {text.copy}
              </Button>
              <Button
                variant="outline-secondary"
                onClick={() => {
                  page.setSecret('');
                  page.setCopyStatus('');
                }}
              >
                {text.cancel}
              </Button>
            </div>
            <p className="admin-muted" role="status">
              {page.copyStatus ? text[page.copyStatus] : ''}
            </p>
          </div>
        </Card>
      </AdminLayout>
    );
  }

  if (page.creating) {
    return (
      <AdminLayout
        language={language}
        activePage="apiAccess"
        title={text.createKey}
        description={text.apiDescription}
        actionError={page.actionError}
      >
        <div className="admin-split is-form">
          <Card>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void page.create();
              }}
            >
              <fieldset disabled={page.busy} className="admin-form">
                <div className="admin-fields">
                  <Input
                    id="key-name"
                    label={text.keyName}
                    required
                    maxLength={100}
                    value={page.name}
                    onChange={(event) => page.setName(event.target.value)}
                  />
                  <Input
                    id="key-expiry"
                    label={text.expires}
                    type="date"
                    required
                    min={page.today}
                    value={page.expiresAt}
                    onChange={(event) => page.setExpiresAt(event.target.value)}
                  />
                </div>
                <fieldset className="admin-equipment">
                  <legend>{text.permissions}</legend>
                  <div className="admin-checks">
                    {page.scopes.map((scope) => (
                      <div className="admin-check" key={scope}>
                        <Checkbox
                          id={`scope-${scope}`}
                          label={text[scopeLabels[scope]]}
                          checked={page.permissions.includes(scope)}
                          onChange={(event) => page.togglePermission(scope, event.target.checked)}
                        />
                      </div>
                    ))}
                  </div>
                </fieldset>
                <Alert variant="warning">{text.secretWarning}</Alert>
                <div className="admin-form-actions">
                  <Button type="submit" loading={page.busy} disabled={!page.canCreate}>
                    {text.createKey}
                  </Button>
                  <Button variant="outline-secondary" onClick={() => page.setCreating(false)}>
                    {text.cancel}
                  </Button>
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
      loading={page.api.loading && !page.api.data}
      error={page.api.error}
      onRetry={page.api.reload}
      actionError={page.actionError}
      actions={
        <Button disabled={page.busy || (page.api.loading && !page.api.data)} onClick={() => page.setCreating(true)}>
          <i className="bi bi-plus-lg" aria-hidden="true" />
          {text.createKey}
        </Button>
      }
    >
      <Card flush>
        {page.keyList.length === 0 ? (
          <EmptyState icon="key" title={text.noResults} />
        ) : (
          <Table caption={text.apiAccess} columns={[{ label: text.keyName, className: 'is-main' }, { label: text.permissions }, { label: text.expires }, { label: text.lastUsed }, { label: text.status }, { label: text.actions, className: 'is-actions' }]}>
            {page.keyList.map((key) => {
              const expired = key.expiresAt !== null && Date.parse(key.expiresAt) <= page.now;
              let status = text.active;
              if (key.revokedAt) status = text.revoked;
              else if (expired) status = text.expired;
              return (
                <tr key={key.id} role="row">
                  <td role="cell" className="is-main" data-label={text.keyName}>
                    <div className="admin-person">
                      <span className="bookit-tile">
                        <i className="bi bi-key" aria-hidden="true" />
                      </span>
                      <span>
                        <strong>
                          <bdi>{key.name}</bdi>
                        </strong>
                      </span>
                    </div>
                  </td>
                  <td role="cell" data-label={text.permissions}>
                    <ul className="admin-tags" role="list">
                      {key.scopes.map((scope) => (
                        <li key={scope}>{text[scopeLabels[scope]] || scope}</li>
                      ))}
                    </ul>
                  </td>
                  <td role="cell" data-label={text.expires}>
                    {key.expiresAt ? formatDate(key.expiresAt, language) : text.noExpiry}
                  </td>
                  <td role="cell" data-label={text.lastUsed}>
                    {key.lastUsedAt ? formatDate(key.lastUsedAt, language) : text.never}
                  </td>
                  <td role="cell" data-label={text.status}>
                    <StatusBadge tone={key.revokedAt || expired ? 'secondary' : 'success'}>
                      {status}
                    </StatusBadge>
                  </td>
                  <td role="cell" className="is-actions" data-label={text.actions}>
                    <div className="admin-row-actions">
                      <Button
                        variant="outline-danger"
                        disabled={Boolean(key.revokedAt) || page.busy}
                        onClick={() => page.setRevoking(key)}
                      >
                        {text.revokeKey}
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
      <Card title={text.documentation}>
        <p>{text.authHint}</p>
        <pre className="bg-body-tertiary p-3 rounded" dir="ltr">
          <code>{`curl '${page.baseUrl}/rooms' \\
  -H 'Authorization: Bearer YOUR_API_KEY'`}</code>
        </pre>
        <a className="btn btn-outline-primary" href={apiUrl('api/docs') + '#/public-api'} target="_blank" rel="noreferrer">
          {text.openSwagger}
        </a>
        <p className="form-text mb-0">{text.swaggerHint}</p>
      </Card>
      <Alert variant="info">{text.apiRulesHint}</Alert>
      <ConfirmDialog
        open={page.revoking !== null}
        title={text.revokeKey}
        onCancel={() => page.setRevoking(null)}
        onConfirm={page.revoke}
        busy={page.busy}
        error={apiErrorMessage(page.actionError, language) || page.actionError}
        confirmLabel={text.revokeKey}
        cancelLabel={text.cancel}
        closeLabel={text.close}
      >
        <p>
          <strong>
            <bdi>{page.revoking?.name}</bdi>
          </strong>
        </p>
      </ConfirmDialog>
    </AdminLayout>
  );
}
