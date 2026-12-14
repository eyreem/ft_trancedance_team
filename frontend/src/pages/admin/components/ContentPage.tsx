import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Alert } from '../../../components/index';
import { adminLayoutText } from '../../../language/translations/admin/adminLayout';
import type { Language } from '../../../language/languages';
import { errorText } from '../adminHelpers';
import { getMenuLinks, type AdminSection } from '../adminMenu';
import LoadError from './LoadError';
import Skeleton from './Skeleton';

export type PageProps = { language: Language };

export type ContentPageProps = PageProps & {
  activePage: AdminSection;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  back?: boolean;
  loading?: boolean;
  error?: string;
  actionError?: string;
  onRetry?: () => void;
  children?: ReactNode;
};

export function PageHeading({ language, activePage, title, description, actions, back, loading, error }: ContentPageProps) {
  const parent = getMenuLinks(language).find((item) => item.id === activePage)!;
  useEffect(() => {
    document.title = `${title} | BookIt`;
    return () => { document.title = 'BookIt'; };
  }, [title]);

  return (
    <header className="mb-4">
      {back && <Link className="d-inline-flex align-items-center gap-2 py-2 small fw-bold text-decoration-none" to={parent.href}>
        <i className="bi bi-arrow-left" aria-hidden="true" />{parent.label}
      </Link>}
      <div className="d-flex flex-wrap align-items-end justify-content-between gap-3">
        <div className="admin-heading-text">
          <h1 className="m-0">{title}</h1>
          {description && <p className="text-body-secondary mt-2 mb-0">{description}</p>}
        </div>
        {actions && <fieldset className="admin-page-actions d-flex flex-wrap gap-2 m-0 p-0 border-0" disabled={loading || Boolean(error)}>
          {actions}
        </fieldset>}
      </div>
    </header>
  );
}

export default function ContentPage(properties: ContentPageProps) {
  const { language, activePage, loading, error, actionError, onRetry, children } = properties;
  let content = children;
  if (loading) content = <Skeleton label={adminLayoutText[language].loading} />;
  else if (error) content = <LoadError language={language} error={error} onRetry={onRetry} />;
  return (
    <section id={`admin-${activePage}`} className="admin-page admin-container py-4">
      <PageHeading {...properties} />
      <div className="d-flex flex-column gap-3 gap-md-4">
        {!loading && !error && actionError && <Alert variant="danger" role="alert">{errorText(actionError, language)}</Alert>}
        {content}
      </div>
    </section>
  );
}
