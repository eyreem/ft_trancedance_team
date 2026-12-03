import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Alert, Button } from '../../components';
import { adminLayoutText } from '../../i18n/admin/adminLayout';
import { apiErrorMessage } from '../../i18n/apiErrors';
import type { Language } from '../../i18n/languages';
import { adminNavigation, type AdminSection } from './adminNavigation';
import Skeleton from './ui/Skeleton';

export type PageProps = {
  language: Language;
};

type AdminLayoutProps = PageProps & {
  activePage: AdminSection;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  /** Adds a link back to the section this page belongs to. */
  back?: boolean;
  actionError?: string;
  loading?: boolean;
  loadingLabel?: string;
  error?: string;
  errorTitle?: string;
  onRetry?: () => void;
  children?: ReactNode;
};

/** One admin page: heading, actions and the loading, error or content state below it. */
export default function AdminLayout(properties: AdminLayoutProps) {
  const {
    language,
    activePage,
    title,
    description,
    actions,
    back = false,
    actionError,
    loading = false,
    loadingLabel,
    error,
    errorTitle,
    onRetry,
    children,
  } = properties;
  const text = adminLayoutText[language];

  useEffect(() => {
    document.title = `${title} | BookIt`;
    return () => { document.title = 'BookIt'; };
  }, [title]);

  function errorMessage(value: string) {
    return apiErrorMessage(value, language) || value;
  }

  const parent = adminNavigation(language).find((item) => item.id === activePage)!;

  let content: ReactNode;
  if (loading) {
    content = <Skeleton label={loadingLabel ?? text.loading} />;
  } else if (error) {
    content = (
      <div className="admin-panel admin-failure" role="alert">
        <span className="admin-tile is-danger"><i className="bi bi-exclamation-circle" aria-hidden="true" /></span>
        <h2>{errorTitle ?? text.loadError}</h2>
        <p>{errorMessage(error)}</p>
        {onRetry && <Button onClick={onRetry}>{text.retry}</Button>}
      </div>
    );
  } else {
    content = (
      <>
        {actionError && <Alert variant="danger" role="alert">{errorMessage(actionError)}</Alert>}
        {children}
      </>
    );
  }

  return (
    <section id={`admin-${activePage}`} className="admin-page">
      <header className="admin-head">
        <div className="admin-container">
          {back && (
            <Link className="admin-back" to={parent.href}>
              <i className="bi bi-arrow-left" aria-hidden="true" />
              {parent.label}
            </Link>
          )}
          <div className="admin-head-row">
            <div className="admin-head-text">
              <h1>{title}</h1>
              {description && <p>{description}</p>}
            </div>
            {actions && (
              <fieldset className="admin-head-actions" disabled={loading || Boolean(error)}>{actions}</fieldset>
            )}
          </div>
        </div>
      </header>
      <div className="admin-container admin-body">{content}</div>
    </section>
  );
}
