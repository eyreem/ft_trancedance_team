import { Link } from 'react-router';
import { authText } from '../../i18n/auth';
import { useLanguage } from '../../i18n/useLanguage';
import { LanguageSwitcher, SiteHeader } from '../public/SiteChrome';
import ThemeSwitcher from '../../components/ThemeSwitcher';

type AccountStatusKind =
  | 'pending'
  | 'rejected'
  | 'suspended'
  | 'forbidden'
  | 'notFound';

type Text = (typeof authText)['en'];

type StatusContent = {
  tone: 'warning' | 'danger' | 'neutral';
  icon: string;
  badge: string;
  title: string;
  description: string;
  href: '/#home' | '/#auth/login';
  action: string;
  primary: boolean;
};

/* Links are absolute ("/#…") because this page also renders under /admin/*. */
function statusContent(kind: AccountStatusKind, text: Text): StatusContent {
  switch (kind) {
    case 'pending':
      return { tone: 'warning', icon: 'hourglass-split', badge: text.pendingBadge, title: text.pendingTitle, description: text.pendingHint, href: '/#auth/login', action: text.logIn, primary: true };
    case 'rejected':
      return { tone: 'danger', icon: 'x-circle', badge: text.accessUpdate, title: text.rejectedTitle, description: text.rejectedHint, href: '/#home', action: text.backToStart, primary: false };
    case 'suspended':
      return { tone: 'warning', icon: 'pause-circle', badge: text.accessUpdate, title: text.suspendedTitle, description: text.suspendedHint, href: '/#auth/login', action: text.logIn, primary: false };
    case 'forbidden':
      return { tone: 'neutral', icon: 'shield-lock', badge: '403', title: text.accessDenied, description: text.deniedHint, href: '/#home', action: text.backToStart, primary: false };
    case 'notFound':
      return { tone: 'neutral', icon: 'signpost-2', badge: '404', title: text.notFound, description: text.notFoundHint, href: '/#home', action: text.backToStart, primary: false };
  }
}

export default function AccountStatus({ kind }: { kind: AccountStatusKind }) {
  const { language, setLanguage } = useLanguage();
  const text = authText[language];
  const content = statusContent(kind, text);
  const actionClass = content.primary
    ? 'btn btn-primary site-btn site-btn-block'
    : 'btn site-btn site-btn-secondary site-btn-block';

  return (
    <div className="site-layout status-layout" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <SiteHeader
        brandHref="/#home"
        actions={
          <>
            <Link className="site-link site-only-wide" to="/#home">{text.backToStart}</Link>
            <Link className="btn site-btn site-btn-secondary site-btn-header" to="/#auth/login">{text.logIn}</Link>
            <ThemeSwitcher language={language} />
            <LanguageSwitcher language={language} onChange={setLanguage} />
          </>
        }
      />

      <main className="status-stage">
        <section
          className={kind === 'pending' ? 'status-card status-card-journey' : 'status-card'}
          aria-labelledby="account-status-title"
        >
          <div className="status-overview">
            <span className={`status-icon tone-${content.tone}`} aria-hidden="true">
              <i className={`bi bi-${content.icon}`} />
            </span>
            <span className={`status-badge tone-${content.tone}`}>{content.badge}</span>
            <div className="status-message">
              <h1 id="account-status-title">{content.title}</h1>
              <p>{content.description}</p>
            </div>
          </div>
          <div className="status-aside">
            {kind === 'pending' && <ApprovalSteps text={text} />}
            <Link className={actionClass} to={content.href}>{content.action}</Link>
          </div>
        </section>
        {content.href !== '/#home' && (
          <Link className="site-link site-only-narrow status-back-link" to="/#home">{text.backToStart}</Link>
        )}
      </main>
    </div>
  );
}

function ApprovalSteps({ text }: { text: Text }) {
  const steps = [
    { state: 'done', icon: 'check-circle', title: text.stepSubmitted, hint: text.stepSubmittedHint, status: text.stepDone },
    { state: 'current', icon: 'hourglass-split', title: text.stepReview, hint: undefined, status: text.stepCurrent },
    { state: 'upcoming', icon: 'circle', title: text.stepReady, hint: text.stepReadyHint, status: text.stepUpcoming },
  ];

  return (
    <ol className="status-steps" aria-label={text.approvalProgress}>
      {steps.map((step) => (
        <li key={step.state} className={`is-${step.state}`} aria-current={step.state === 'current' ? 'step' : undefined}>
          <i className={`bi bi-${step.icon}`} aria-hidden="true" />
          <div>
            <p className="status-step-title">
              {step.title}
              <span className="visually-hidden"> ({step.status})</span>
            </p>
            {step.hint && <p className="status-step-hint">{step.hint}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
