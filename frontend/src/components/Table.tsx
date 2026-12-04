import type { ReactNode } from 'react';

type TableProps = {
  caption: string;
  columns: string[];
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
            {columns.map((column, index) => (
              <th key={column} role="columnheader" scope="col"
                className={index === columns.length - 1 ? 'is-actions' : undefined}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">{children}</tbody>
      </table>
    </div>
  );
}
