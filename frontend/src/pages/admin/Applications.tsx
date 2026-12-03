import { useEffect, useState } from 'react';
import { Alert, Avatar, Button, Checkbox } from '../../components';
import { applicationsText } from '../../i18n/admin/applications';
import { apiErrorMessage } from '../../i18n/apiErrors';
import { locales } from '../../i18n/languages';
import { apiRequest, useAdminData, toAdminUser, type ApiUser } from './adminApi';
import type { AdminUser } from './adminData';
import { formatDate } from './adminHelpers';
import AdminLayout, { type PageProps } from './AdminLayout';
import Dialog from './ui/Dialog';
import Empty from './ui/Empty';
import Panel from './ui/Panel';
import Sheet from './ui/Sheet';

const statuses = ['pending', 'approved', 'rejected'] as const;
const statusTones = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  suspended: 'danger',
} as const;

export default function Applications({ language }: PageProps) {
  const text = applicationsText[language];
  const number = new Intl.NumberFormat(locales[language]);
  const api = useAdminData<{ users: ApiUser[] }>('admin/users');
  const userList = api.data?.users.map(toAdminUser) ?? [];
  const source = userList.filter((user) => user.role === 'student');
  const count = (value: AdminUser['status']) => source.filter((user) => user.status === value).length;
  const [compact, setCompact] = useState(() => window.innerWidth < 1100);

  useEffect(() => {
    function resize() {
      setCompact(window.innerWidth < 1100);
    }
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  const [status, setStatus] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [selectedId, setSelectedId] = useState('');
  const [verified, setVerified] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const rows = source.filter((user) => user.status === status);
  const selected = rows.find((user) => user.id === selectedId);

  function selectUser(user: AdminUser) {
    setSelectedId(user.id);
    setVerified(false);
  }

  async function review(decision: 'approved' | 'rejected') {
    if (busy || !selected) return;
    if (decision === 'approved' && !verified) return;

    setBusy(true);
    setActionError('');
    try {
      const action = decision === 'approved' ? 'approve' : 'reject';
      await apiRequest(`admin/users/${selected.id}/${action}`, { method: 'PATCH' });
      api.reload();

      setRejecting(false);
      setSelectedId('');
      setVerified(false);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : text.actionError);
    } finally {
      setBusy(false);
    }
  }

  const locked = busy || api.loading;
  const reviewPanel = selected && (
    <div className="admin-review">
      <div className="admin-person">
        <Avatar name={selected.name} size={56} />
        <span>
          <strong><bdi>{selected.name}</bdi></strong>
          <small><bdi>{selected.email}</bdi></small>
        </span>
      </div>
      <p className="admin-review-meta">
        <span className={`admin-status is-${statusTones[selected.status]}`}>{text[selected.status]}</span>
        <span>{text.submitted}: {formatDate(selected.createdAt, language)}</span>
      </p>
      {selected.status === 'pending' && (
        <>
          <Alert variant="warning">{text.eligibilityHint}</Alert>
          <div className="admin-check">
            <Checkbox
              id="eligibility"
              label={text.eligibility}
              checked={verified}
              disabled={busy}
              onChange={(event) => setVerified(event.target.checked)}
            />
          </div>
          {actionError && compact && <Alert variant="danger" role="alert">{apiErrorMessage(actionError, language) || actionError}</Alert>}
          <div className="admin-stack">
            <Button disabled={!verified || locked} loading={busy && !rejecting} onClick={() => review('approved')}>
              {text.approve}
            </Button>
            <Button
              variant="outline-secondary"
              className="admin-btn-danger"
              disabled={locked}
              onClick={() => setRejecting(true)}
            >
              {text.reject}
            </Button>
          </div>
        </>
      )}
    </div>
  );

  return (
    <AdminLayout
      language={language}
      activePage="applications"
      title={text.applications}
      description={text.applicationDescription}
      loading={api.loading && !api.data}
      error={api.error}
      onRetry={api.reload}
      actionError={actionError}
    >
      <div className="admin-segmented" role="group" aria-label={text.status}>
        {statuses.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={status === value}
            disabled={busy}
            onClick={() => {
              setStatus(value);
              setSelectedId('');
            }}
          >
            {text[value]}
            <span className="admin-segmented-count">{number.format(count(value))}</span>
          </button>
        ))}
      </div>
      <div className="admin-split is-even">
        <Panel flush>
          {rows.length === 0 ? (
            <Empty icon={status === 'pending' ? 'check-lg' : 'person-check'} title={text.noResults} />
          ) : (
            <ul className="admin-list" role="list" aria-label={text[status]}>
              {rows.map((user) => (
                <li key={user.id}>
                  <button
                    type="button"
                    className="admin-list-item"
                    disabled={busy}
                    aria-pressed={selectedId === user.id}
                    onClick={() => selectUser(user)}
                  >
                    <Avatar name={user.name} size={44} />
                    <span className="admin-list-text">
                      <strong><bdi>{user.name}</bdi></strong>
                      <small>{text.submitted}: {formatDate(user.createdAt, language)}</small>
                    </span>
                    <span className="admin-list-action">
                      {text.review}
                      <i className="bi bi-chevron-right" aria-hidden="true" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        {compact ? (
          <Sheet
            open={Boolean(selected)}
            title={text.reviewApplication}
            closeLabel={text.close}
            busy={busy}
            onClose={() => setSelectedId('')}
          >
            {reviewPanel}
          </Sheet>
        ) : (
          <Panel title={text.reviewApplication} className="admin-sticky">
            {reviewPanel ?? <Empty icon="person-lines-fill" title={text.selectApplication} />}
          </Panel>
        )}
      </div>
      <Dialog
        language={language}
        open={rejecting}
        title={text.reject}
        onCancel={() => setRejecting(false)}
        onConfirm={() => review('rejected')}
        busy={busy}
        error={actionError}
        confirmDisabled={!selected}
        confirmLabel={text.reject}
        cancelLabel={text.cancel}
        closeLabel={text.close}
      >
        <p><strong><bdi>{selected?.name}</bdi></strong></p>
      </Dialog>
    </AdminLayout>
  );
}
