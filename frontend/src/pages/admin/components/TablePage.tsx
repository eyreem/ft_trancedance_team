import type { ReactNode } from 'react';
import type { TableColumn } from '../../../components/Table';
import { Alert, Button, Card, EmptyState, Table } from '../../../components/index';
import { adminLayoutText } from '../../../language/translations/admin/adminLayout';
import { errorText } from '../adminHelpers';
import { PageHeading, type ContentPageProps } from './ContentPage';
import LoadError from './LoadError';
import Skeleton from './Skeleton';

type TablePageProps = ContentPageProps & {
  columns: TableColumn[];
  intro?: ReactNode;
  filters?: ReactNode;
  isEmpty: boolean;
  emptyTitle: string;
  emptyIcon?: string;
  onClearFilters?: () => void;
  pagination?: ReactNode;
  footer?: ReactNode;
  dialogs?: ReactNode;
};

export default function TablePage(properties: TablePageProps) {
  const { language, activePage, loading, error, actionError, onRetry, columns, intro, filters,
    isEmpty, emptyTitle, emptyIcon, onClearFilters, pagination, footer, dialogs, children } = properties;
  const text = adminLayoutText[language];
  let content = <Table caption={properties.title} columns={columns}>{children}</Table>;
  if (error) content = <LoadError language={language} error={error} onRetry={onRetry} />;
  else if (loading) content = <Skeleton label={text.loading} />;
  else if (isEmpty) content = <EmptyState icon={emptyIcon} title={emptyTitle} action={onClearFilters && (
    <Button variant="outline-secondary" onClick={onClearFilters}>{text.clearFilters}</Button>
  )} />;
  return (
    <section id={`admin-${activePage}`} className="admin-page admin-container py-4">
      <PageHeading {...properties} />
      <div className="d-flex flex-column gap-3 gap-md-4">
        {actionError && <Alert variant="danger" role="alert">{errorText(actionError, language)}</Alert>}
        {intro}
        <Card flush>
          {filters && <div className="admin-filters">{filters}</div>}
          {content}
          {!loading && !error && pagination}
          {!error && footer && <div className="admin-card-footer d-flex flex-wrap align-items-center gap-3 px-3 px-md-4 py-3 border-top">{footer}</div>}
        </Card>
      </div>
      {dialogs}
    </section>
  );
}
