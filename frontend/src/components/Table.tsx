import type { Key, ReactNode } from 'react';
import EmptyState from './EmptyState';

type TableColumn<T> = {
  key: string;
  header: ReactNode;
  render: (row: T) => ReactNode;
};

type TableProps<T> = {
  caption: string;
  columns: TableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => Key;
  emptyMessage?: string;
};

export default function Table<T>(properties: TableProps<T>) {
  const {
    caption,
    columns,
    rows,
    getRowKey,
    emptyMessage = 'No results found.',
  } = properties;

  return (
    <div className="table-responsive">
      <table className="table align-middle bookit-table mb-0">
        <caption>{caption}</caption>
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
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length}>
                <EmptyState title={emptyMessage} />
              </td>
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
  );
}
