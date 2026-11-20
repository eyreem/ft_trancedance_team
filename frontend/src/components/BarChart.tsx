import EmptyState from './EmptyState';

type BarChartItem = { label: string; value: number };
type BarChartProps = {
  title: string;
  items: BarChartItem[];
  emptyMessage?: string;
  formatValue?: (value: number) => string;
  activeIndex?: number;
  badge?: string;
  onSelect?: (index: number) => void;
};

export default function BarChart(properties: BarChartProps)
{
  const {
    title,
    items,
    emptyMessage = 'No chart data yet.',
    formatValue = String,
    activeIndex,
    badge,
    onSelect,
  } = properties;

  if (items.length === 0) return <EmptyState title={emptyMessage} />;

  const values = items.map((item) =>
  {
    if (!Number.isFinite(item.value)) return 0;
    return Math.max(0, item.value);
  });
  const max = Math.max(1, ...values);

  return (
    <figure className="mb-0">
      <figcaption className="d-flex align-items-center justify-content-between gap-2 mb-3">
        <span className="fw-semibold">{title}</span>
        {badge && <span className="badge text-bg-secondary">{badge}</span>}
      </figcaption>
      <div className="chart-scroll">
        <div className="bar-chart">
          {items.map((item, index) => (
            <button
              key={`${item.label}-${index}`}
              type="button"
              className={`bar-chart-column ${index === activeIndex ? 'active' : ''}`}
              disabled={!onSelect}
              aria-pressed={onSelect ? index === activeIndex : undefined}
              onClick={() => onSelect?.(index)}
            >
              <span>{formatValue(values[index])}</span>
              <span className="bar-chart-track">
                <span className="bar-chart-bar" style={{ height: (values[index] / max) * 155 }} />
              </span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>
    </figure>
  );
}
