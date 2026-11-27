import { Brand, Button, Card, EmptyState, ThemeToggle } from '../../components';
import { authText } from '../../i18n/auth';
import { useLanguage } from '../../i18n/useLanguage';
import { languageLabels } from '../../i18n/languages';

export type AccountStatusKind =
  | 'pending'
  | 'rejected'
  | 'suspended'
  | 'forbidden'
  | 'notFound';

export default function AccountStatus({ kind }: { kind: AccountStatusKind }) {
  const { language, setLanguage } = useLanguage();
  const text = authText[language];

  return (
    <div className="account-state-layout" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <header className="account-state-header">
        <Brand href="#home" />
        <nav aria-label={text.accountAccess}>
          <a href="#home">{text.returnHome}</a>
          <a href="#auth/login">{text.goToLogin}</a>
        </nav>
        <div className="d-flex align-items-center gap-2">
          <ThemeToggle language={language} />
          <div className="language-switch" role="group" aria-label={languageLabels[language]}>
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
        {kind === 'pending' ? <PendingState text={text} /> : <BlockedState kind={kind} text={text} />}
      </main>
    </div>
  );
}

type Text = (typeof authText)['en'];

function PendingState({ text }: { text: Text }) {
  return (
    <Card className="account-state-card account-pending-card">
      <div className="account-state-symbol" aria-hidden="true">◷</div>
      <span className="account-state-badge">{text.livePendingBadge}</span>
      <h1>{text.pendingTitle}</h1>
      <p>{text.livePendingHint}</p>
      <ol className="account-progress">
        <li className="is-complete">
          <strong>{text.accountCreated}</strong>
          <span>{text.liveAccountCreatedHint}</span>
        </li>
        <li className="is-current">
          <strong>{text.adminVerification}</strong>
        </li>
        <li>
          <strong>{text.readyToReserve}</strong>
          <span>{text.readyToReserveHint}</span>
        </li>
      </ol>
      <div className="account-state-actions">
        <a className="btn btn-primary" href="#auth/login">{text.goToLogin}</a>
      </div>
    </Card>
  );
}

function BlockedState(properties: { kind: Exclude<AccountStatusKind, 'pending'>; text: Text }) {
  const { kind, text } = properties;
  const content = {
    rejected: {
      code: text.accountAccess,
      title: text.rejectedTitle,
      description: text.liveRejectedHint,
      href: '#home',
      action: text.returnHome,
    },
    suspended: {
      code: text.accountAccess,
      title: text.suspendedTitle,
      description: text.suspendedHint,
      href: '#auth/login',
      action: text.goToLogin,
    },
    forbidden: {
      code: '403',
      title: text.accessDenied,
      description: text.liveDeniedHint,
      href: '#home',
      action: text.returnHome,
    },
    notFound: {
      code: '404',
      title: text.notFound,
      description: text.notFoundHint,
      href: '#home',
      action: text.returnHome,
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
