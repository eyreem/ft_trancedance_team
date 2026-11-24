import { useRef, useState } from 'react';
import {
  Alert,
  Avatar,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  Input,
} from '../../components';
import { applicationsText } from '../../i18n/admin/applications';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import { formatDate } from './adminHelpers';
import { previewUsers } from './adminData';
import type { AdminUser } from './adminData';

type ApplicationsProps = PageProps & {
  users?: AdminUser[];
  onReview?: (id: string, decision: 'approved' | 'rejected', note: string) => void | Promise<void>;
};
const statuses = ['pending', 'approved', 'rejected'] as const;
const statusColors = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  suspended: 'danger',
} as const;

export default function Applications(properties: ApplicationsProps = {})
{
  const { language: providedLanguage, onLanguageChange, users, onReview, ...page } = properties;

  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = applicationsText[language];
  // API M3: GET /admin/users -> response.users; filter students and status here.
  let userList = users;
  if (!userList) userList = previewUsers;
  const source = userList.filter((user) => user.role === 'student');
  const reviewPanel = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<(typeof statuses)[number]>('pending');
  const [selectedId, setSelectedId] = useState('');
  const [verified, setVerified] = useState(false);
  const [note, setNote] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const rows = source.filter((user) => user.status === status);
  const selected = rows.find((user) => user.id === selectedId);

  function selectUser(user: AdminUser)
  {
    setSelectedId(user.id);
    setVerified(false);
    setNote('');
    setReason('');
    if (window.matchMedia('(max-width: 991px)').matches) {
      reviewPanel.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }

  async function review(decision: 'approved' | 'rejected')
  {
    if (busy || !selected || !onReview) return;
    if (decision === 'approved' && !verified) return;
    if (decision === 'rejected' && !reason.trim()) return;

    setBusy(true);
    setActionError('');
    try {
      let reviewNote = note.trim();
      if (decision === 'rejected') reviewNote = reason.trim();
      // API M3: PATCH /admin/users/:id/approve or /admin/users/:id/reject.
      // The current backend does not store the review note or rejection reason.
      await onReview(selected.id, decision, reviewNote);
      setRejecting(false);
      setSelectedId('');
      setVerified(false);
    } catch {
      setActionError(text.actionError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminLayout
      activePage="applications"
      {...page}
      language={language}
      onLanguageChange={setLanguage}
      title={text.applications}
      description={text.applicationDescription}
      preview={page.preview ?? users === undefined}
      actionError={actionError}
    >
      <div className="filter-tabs">
        {statuses.map((value) => (
          <button
            key={value}
            type="button"
            className={status === value ? 'active' : ''}
            aria-pressed={status === value}
            disabled={busy}
            onClick={() =>
            {
              setStatus(value);
              setSelectedId('');
            }}
          >
            {text[value]} (
            {new Intl.NumberFormat(language).format(
              source.filter((user) => user.status === value).length,
            )}
            )
          </button>
        ))}
      </div>
      <div className="row g-3">
        <div className="col-12 col-lg-6">
          <Card>
            <h2 className="h6">{text[status]}</h2>
            {rows.length === 0 ? (
              <EmptyState title={text.noResults} />
            ) : (
              rows.map((user) => (
                <div className="applicant" key={user.id}>
                  <Avatar name={user.name} size={34} />
                  <div className="applicant-info">
                    <strong>
                      <bdi>{user.name}</bdi>
                    </strong>
                    <p>
                      {text.submitted}: {formatDate(user.createdAt, language)}
                    </p>
                  </div>
                  <Button
                    variant="link"
                    disabled={busy}
                    className={selectedId === user.id ? 'active' : ''}
                    aria-pressed={selectedId === user.id}
                    onClick={() => selectUser(user)}
                  >
                    {text.review}
                  </Button>
                </div>
              ))
            )}
          </Card>
        </div>
        <div className="col-12 col-lg-6" ref={reviewPanel} style={{ scrollMarginTop: 80 }}>
          <Card className="h-100">
            <p className="eyebrow mb-2">{text.reviewApplication}</p>
            {!selected ? (
              <EmptyState title={text.selectApplication} />
            ) : (
              <>
                <span className={`badge text-bg-${statusColors[selected.status]}`}>
                  {text[selected.status]}
                </span>
                <h2 className="h4 mt-4">
                  <bdi>{selected.name}</bdi>
                </h2>
                <p className="text-secondary mb-2">
                  <bdi>{selected.email}</bdi>
                </p>
                <p className="small text-secondary mb-4">
                  {text.submitted}: {formatDate(selected.createdAt, language)}
                </p>
                {selected.status === 'pending' && (
                  <>
                    <Alert variant="warning">{text.eligibilityHint}</Alert>
                    <Checkbox
                      id="eligibility"
                      label={text.eligibility}
                      checked={verified}
                      disabled={busy}
                      onChange={(event) => setVerified(event.target.checked)}
                    />
                    <div className="mt-3">
                      <Input
                        id="review-note"
                        label={text.reviewNote}
                        value={note}
                        disabled={busy}
                        onChange={(event) => setNote(event.target.value)}
                      />
                    </div>
                    <div className="review-actions">
                      <Button
                        disabled={!onReview || !verified}
                        loading={busy}
                        onClick={() => review('approved')}
                      >
                        {text.approve}
                      </Button>
                      <Button
                        variant="outline-secondary"
                        disabled={!onReview || busy}
                        onClick={() => setRejecting(true)}
                      >
                        {text.reject}
                      </Button>
                    </div>
                  </>
                )}
              </>
            )}
          </Card>
        </div>
      </div>
      <ConfirmDialog
        open={rejecting}
        title={text.reject}
        onCancel={() => setRejecting(false)}
        onConfirm={() => review('rejected')}
        busy={busy}
        confirmDisabled={!reason.trim() || !selected}
        confirmLabel={text.reject}
        cancelLabel={text.cancel}
        closeLabel={text.close}
      >
        <p>
          <bdi>{selected?.name}</bdi>
        </p>
        <Input
          id="reject-reason"
          label={text.reason}
          disabled={busy}
          required
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        {actionError && (
          <Alert variant="danger" role="alert">
            {actionError}
          </Alert>
        )}
      </ConfirmDialog>
    </AdminLayout>
  );
}
