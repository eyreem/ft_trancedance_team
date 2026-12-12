import type { ReactNode } from 'react';

export type TableColumn = string | { label: string; className?: string };

type TableProps = {
  caption: string;
  columns: TableColumn[];
  children: ReactNode;
};

export default function Table({ caption, columns, children }: TableProps) {
  return (
    <div className="bookit-table-wrap">
      <table className="table table-hover align-middle mb-0 bookit-table" role="table">
        <caption className="visually-hidden">{caption}</caption>
        <thead role="rowgroup">
          <tr role="row">
            {columns.map((column, index) => {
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

type CellProps = {
  label: string;
  kind?: 'main' | 'number' | 'actions';
  children: ReactNode;
};

export function TableRow({ children }: { children: ReactNode }) {
  return <tr role="row">{children}</tr>;
}

export function TableCell({ label, kind, children }: CellProps) {
  const className = kind ? `is-${kind}` : undefined;
  return (
    <td role="cell" className={className} data-label={label}>
      {children}
    </td>
  );
}
