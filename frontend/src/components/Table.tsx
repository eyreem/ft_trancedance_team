import type { Key, ReactNode } from 'react';
import EmptyState from './EmptyState';
import Spinner from './Spinner';

export type TableColumn<T> = {
  key: string;
  header: ReactNode;
  render: (row: T) => ReactNode;
};
type TableProps<T> = {
  caption: string;
  columns: TableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => Key;
  loading?: boolean;
  loadingLabel?: string;
  emptyMessage?: string;
  mobileRender?: (row: T) => ReactNode;
};

export default function Table<T>(properties: TableProps<T>) {
  const {
    caption,
    columns,
    rows,
    getRowKey,
    loading = false,
    loadingLabel,
    emptyMessage = 'No results found.',
    mobileRender,
  } = properties;

  let feedback: ReactNode = null;

  if (loading) {
    feedback = <Spinner label={loadingLabel} />;
  } else if (rows.length === 0) {
    feedback = <EmptyState title={emptyMessage} />;
  }

  return (
    <>
      <div className={mobileRender ? 'table-desktop' : undefined}>
        <div className="table-responsive" role="region" aria-label={caption} tabIndex={0}>
          <table className="table align-middle bookit-table mb-0" aria-busy={loading}>
            <caption className="visually-hidden">{caption}</caption>
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column.key} scope="col">
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {feedback ? (
                <tr>
                  <td colSpan={columns.length}>{feedback}</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={getRowKey(row)}>
                    {columns.map((column) => (
                      <td key={column.key}>{column.render(row)}</td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      {mobileRender && (
        <div className="table-mobile" role="region" aria-label={caption}>
          {feedback ?? rows.map((row) => <div key={getRowKey(row)}>{mobileRender(row)}</div>)}
        </div>
      )}
    </>
  );
}
