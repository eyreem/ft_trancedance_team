import { EmptyState } from '../../../components';

type PieChartProps = {
  title: string;
  items: { label: string; value: number; color: string }[];
  emptyMessage?: string;
  formatValue?: (value: number) => string;
};

export default function PieChart({ title, items, emptyMessage = '', formatValue = String }: PieChartProps) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  let end = 0;
  const slices = items.map((item) => {
    const start = end;
    end += total ? item.value / total * 100 : 0;
    return `${item.color} ${start}% ${end}%`;
  });

  return (
    <figure className="bookit-chart m-0">
      <figcaption>{title}</figcaption>
      {total === 0 ? (
        <EmptyState icon="pie-chart" title={emptyMessage} />
      ) : (
        <div className="d-flex flex-wrap align-items-center justify-content-center gap-4">
          <div className="bookit-pie" style={{ background: `conic-gradient(${slices.join(', ')})` }} aria-hidden="true" />
          <ul className="list-unstyled d-grid gap-2 m-0 p-0">
            {items.map((item) => (
              <li key={item.label} className="d-flex align-items-center gap-2">
                <span className="bookit-pie-dot" style={{ background: item.color }} aria-hidden="true" />
                <span>{item.label}</span>
                <strong>{formatValue(item.value)} ({Math.round(item.value / total * 100)}%)</strong>
              </li>
            ))}
          </ul>
        </div>
      )}
    </figure>
  );
}
