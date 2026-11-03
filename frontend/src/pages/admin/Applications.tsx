import { useState } from 'react';
import {
  Alert,
  Avatar,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  Input,
  StatusBadge,
} from '../../components';
import useAdminLanguage from '../../hooks/useAdminLanguage';
import { adminText } from '../../i18n/admin';
import AdminLayout from '../../layouts/AdminLayout';
import { formatDate } from '../../utils/dates';
import { previewUsers } from '../../preview/adminData';
import type { AdminUser, PageProps } from '../../types/admin';
import useAdminAction from '../../hooks/useAdminAction';

type Props = PageProps & {
  users?: AdminUser[];
  onReview?: (id: string, decision: 'approved' | 'rejected', note: string) => void | Promise<void>;
};
const statuses = ['pending', 'approved', 'rejected'] as const;
const badges = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  suspended: 'Suspended',
} as const;

export default function Applications({
  language: providedLanguage,
  onLanguageChange,
  users,
  onReview,
  ...page
}: Props = {}) {
  const { language, setLanguage } = useAdminLanguage(providedLanguage, onLanguageChange);
  const text = adminText[language];
  const source = (users ?? previewUsers).filter((user) => user.role === 'student');
  const [status, setStatus] = useState<(typeof statuses)[number]>('pending');
  const [selectedId, setSelectedId] = useState('');
  const [verified, setVerified] = useState(false);
  const [note, setNote] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const action = useAdminAction(text.actionError);
  const rows = source.filter((user) => user.status === status);
  const selected = rows.find((user) => user.id === selectedId);

  function selectUser(user: AdminUser) {
    setSelectedId(user.id);
    setVerified(false);
    setNote('');
    setReason('');
  }

  async function review(decision: 'approved' | 'rejected') {
    if (
      !selected ||
      !onReview ||
      (decision === 'approved' && !verified) ||
      (decision === 'rejected' && !reason.trim())
    )
      return;
    const saved = await action.run(() =>
      onReview(selected.id, decision, decision === 'rejected' ? reason.trim() : note.trim()),
    );
    if (saved) {
      setRejecting(false);
      setSelectedId('');
      setVerified(false);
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
      actionError={action.error}
    >
      <div className="filter-tabs" role="group" aria-label={text.status}>
        {statuses.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={status === value}
            disabled={action.busy}
            onClick={() => {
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
                    disabled={action.busy}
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
        <div className="col-12 col-lg-6">
          <Card className="h-100">
            <p className="eyebrow mb-2">{text.reviewApplication}</p>
            {!selected ? (
              <EmptyState title={text.selectApplication} />
            ) : (
              <>
                <StatusBadge variant={badges[selected.status]}>{text[selected.status]}</StatusBadge>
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
                      disabled={action.busy}
                      onChange={(event) => setVerified(event.target.checked)}
                    />
                    <div className="mt-3">
                      <Input
                        id="review-note"
                        label={text.reviewNote}
                        value={note}
                        disabled={action.busy}
                        onChange={(event) => setNote(event.target.value)}
                      />
                    </div>
                    <div className="review-actions">
                      <Button
                        disabled={!onReview || !verified}
                        loading={action.busy}
                        onClick={() => review('approved')}
                      >
                        {text.approve}
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={!onReview || action.busy}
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
        busy={action.busy}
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
          disabled={action.busy}
          required
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        {action.error && <Alert variant="danger">{action.error}</Alert>}
      </ConfirmDialog>
    </AdminLayout>
  );
}
