import type { ReactNode } from 'react';

/** A column is its label, or { label, className } to set the header class (is-main, is-number, is-actions). */
type TableColumn = string | { label: string; className?: string };

type TableProps = {
  caption: string;
  columns: TableColumn[];
  className?: string;
  children: ReactNode;
};

export default function Table({ caption, columns, className = '', children }: TableProps) {
  return (
    <div className={`bookit-table-wrap ${className}`}>
      <table className="bookit-table" role="table">
        <caption className="visually-hidden">{caption}</caption>
        <thead role="rowgroup">
          <tr role="row">
            {columns.map((column, index) => {
              // A plain label in the last position is the actions column.
              const header = typeof column === 'string'
                ? { label: column, className: index === columns.length - 1 ? 'is-actions' : undefined }
                : column;
              return (
                <th key={header.label} role="columnheader" scope="col" className={header.className}>
                  {header.label}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody role="rowgroup">{children}</tbody>
      </table>
    </div>
  );
}
