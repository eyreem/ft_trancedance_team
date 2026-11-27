import { useState } from 'react';
import { Alert, Brand, Button, Card, EmptyState, Spinner, ThemeToggle } from '../../components';
import { authText } from '../../i18n/auth';
import { useLanguage } from '../../i18n/useLanguage';
import type { AuthPageProps } from './authTypes';

export type AccountStatusKind =
  | 'pending'
  | 'rejected'
  | 'suspended'
  | 'forbidden'
  | 'notFound';

type AccountStatusProps = AuthPageProps & {
  kind: AccountStatusKind;
  onCheckStatus?: () => void | Promise<void>;
};

export default function AccountStatus(properties: AccountStatusProps) {
  const {
    kind,
    language: providedLanguage,
    onLanguageChange,
    loading = false,
    error,
    onCheckStatus,
    preview = false,
  } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = authText[language];
  const [checking, setChecking] = useState(false);
  const [checked, setChecked] = useState(false);
  const [actionError, setActionError] = useState('');

  async function checkStatus() {
    if (checking || loading) return;
    setChecking(true);
    setChecked(false);
    setActionError('');
    try {
      if (onCheckStatus) await onCheckStatus();
      setChecked(true);
    } catch {
      setActionError(text.errorGeneric);
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="account-state-layout" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <header className="account-state-header">
        <Brand href="#home" />
        <nav aria-label={text.accountAccess}>
          <a href="#rooms">{text.backToRooms}</a>
          <a href="#auth/login">{text.goToLogin}</a>
          <a className="btn btn-primary" href="#auth/register">{text.goToRegister}</a>
        </nav>
        <div className="d-flex align-items-center gap-2">
          <ThemeToggle language={language} />
          <div className="language-switch" role="group" aria-label="Language">
            {(['en', 'fr', 'ar'] as const).map((value) => (
              <Button
                key={value}
                variant={language === value ? 'primary' : 'outline-secondary'}
                lang={value}
                aria-pressed={language === value}
                disabled={!setLanguage}
                onClick={() => setLanguage?.(value)}
              >
                {value.toUpperCase()}
              </Button>
            ))}
          </div>
        </div>
      </header>

      <main className="account-state-main">
        {loading ? (
          <Card className="account-state-card">
            <Spinner label={kind === 'pending' ? text.loadingRegister : text.loadingLogin} />
          </Card>
        ) : error ? (
          <Alert variant="danger" role="alert">
            <strong>{text.submissionErrorTitle}</strong>
            <p>{error}</p>
          </Alert>
        ) : kind === 'pending' ? (
          <PendingState
            checking={checking}
            checked={checked}
            actionError={actionError}
            onCheckStatus={() => void checkStatus()}
            text={text}
            preview={preview}
            canCheck={Boolean(onCheckStatus)}
          />
        ) : (
          <BlockedState kind={kind} text={text} preview={preview} />
        )}
      </main>
    </div>
  );
}

type Text = (typeof authText)['en'];

function PendingState(properties: {
  checking: boolean;
  checked: boolean;
  preview: boolean;
  canCheck: boolean;
  actionError: string;
  onCheckStatus: () => void;
  text: Text;
}) {
  const { checking, checked, actionError, onCheckStatus, text, preview, canCheck } = properties;
  return (
    <Card className="account-state-card account-pending-card">
      <div className="account-state-symbol" aria-hidden="true">◷</div>
      <span className="account-state-badge">{preview ? text.pendingBadge : text.livePendingBadge}</span>
      <h1>{text.pendingTitle}</h1>
      <p>{preview ? text.pendingHint : text.livePendingHint}</p>
      <ol className="account-progress">
        <li className="is-complete">
          <strong>{text.accountCreated}</strong>
          <span>{preview ? text.accountCreatedHint : text.liveAccountCreatedHint}</span>
        </li>
        <li className="is-current">
          <strong>{text.adminVerification}</strong>
          <span>{preview ? text.adminVerificationHint : text.livePendingHint}</span>
        </li>
        <li>
          <strong>{text.readyToReserve}</strong>
          <span>{text.readyToReserveHint}</span>
        </li>
      </ol>
      {actionError && <Alert variant="danger" role="alert">{actionError}</Alert>}
      {checked && <Alert variant="info" role="status">{preview ? text.statusChecked : text.livePendingBadge}</Alert>}
      <div className="account-state-actions">
        {(preview || canCheck) && <Button loading={checking} onClick={onCheckStatus}>{preview ? text.checkStatus : text.liveCheckStatus}</Button>}
        <a className="btn btn-outline-secondary" href="#auth/login">{text.logoutPreview}</a>
      </div>
    </Card>
  );
}

function BlockedState(properties: { kind: Exclude<AccountStatusKind, 'pending'>; text: Text; preview: boolean }) {
  const { kind, text, preview } = properties;
  const content = {
    rejected: {
      code: text.accountAccess,
      title: text.rejectedTitle,
      description: preview ? text.rejectedHint : text.liveRejectedHint,
      href: '#rooms',
      action: text.returnHome,
    },
    suspended: {
      code: text.accountAccess,
      title: text.suspendedTitle,
      description: text.suspendedHint,
      href: '#auth/login',
      action: text.logoutPreview,
    },
    forbidden: {
      code: '403',
      title: text.accessDenied,
      description: preview ? text.accessDeniedHint : text.liveDeniedHint,
      href: '#rooms',
      action: text.backToRooms,
    },
    notFound: {
      code: '404',
      title: text.notFound,
      description: text.notFoundHint,
      href: '#rooms',
      action: text.backToRooms,
    },
  }[kind];

  return (
    <Card className="account-state-card account-blocked-card">
      <span className="account-state-badge">{content.code}</span>
      <EmptyState
        title={content.title}
        description={content.description}
        action={<a className="btn btn-outline-secondary" href={content.href}>{content.action}</a>}
      />
    </Card>
  );
}
