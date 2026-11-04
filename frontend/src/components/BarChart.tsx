import { useId } from 'react';
import EmptyState from './EmptyState';

export type BarChartItem = { label: string; value: number };
type BarChartProps = {
  title: string;
  items: BarChartItem[];
  emptyMessage?: string;
  formatValue?: (value: number) => string;
  highlightIndex?: number;
  badge?: string;
  selectedIndex?: number;
  onSelect?: (index: number) => void;
};

export default function BarChart(properties: BarChartProps) {
  const {
    title,
    items,
    emptyMessage = 'No chart data yet.',
    formatValue = String,
    highlightIndex,
    badge,
    selectedIndex,
    onSelect,
  } = properties;

  const id = useId();
  const values = items.map((item) => (Number.isFinite(item.value) ? Math.max(0, item.value) : 0));
  const max = Math.max(1, ...values);
  if (!items.length) {
    return <EmptyState title={emptyMessage} />;
  }
  const width = Math.max(420, items.length * 64);
  const step = (width - 40) / items.length;
  return (
    <figure className="mb-0">
      <figcaption id={id} className="d-flex align-items-center justify-content-between gap-2 mb-3">
        <span className="fw-semibold">{title}</span>
        {badge && <span className="badge text-bg-secondary">{badge}</span>}
      </figcaption>
      <div className="chart-scroll" tabIndex={0} role="region" aria-labelledby={id}>
        <svg
          viewBox={`0 0 ${width} 240`}
          style={{ minWidth: width }}
          role={onSelect ? 'group' : 'img'}
          aria-labelledby={`${id}-title`}
          aria-describedby={`${id}-description`}
        >
          <title id={`${id}-title`}>{title}</title>
          <desc id={`${id}-description`}>
            {items.map((item, index) => `${item.label}: ${formatValue(values[index])}`).join('; ')}
          </desc>
          <line x1="20" x2={width - 20} y1="200" y2="200" stroke="var(--color-chart-grid)" />
          {items.map((item, index) => {
            const height = (values[index] / max) * 155;
            const x = 20 + index * step + step * 0.2;
            return (
              <g key={`${item.label}-${index}`}>
                <rect
                  x={x}
                  y={200 - height}
                  width={step * 0.6}
                  height={height}
                  rx="3"
                  fill={
                    index === (selectedIndex ?? highlightIndex)
                      ? 'var(--color-primary)'
                      : 'var(--color-chart-bar)'
                  }
                />
                <text
                  x={x + step * 0.3}
                  y={190 - height}
                  textAnchor="middle"
                  fontSize="12"
                  fill="currentColor"
                >
                  {formatValue(values[index])}
                </text>
                <text
                  x={x + step * 0.3}
                  y="225"
                  textAnchor="middle"
                  fontSize="12"
                  fill="currentColor"
                >
                  {item.label}
                </text>
                {onSelect && (
                  <rect
                    x={20 + index * step}
                    y="25"
                    width={step}
                    height="210"
                    fill="var(--color-transparent)"
                    className="chart-bar-target"
                    role="button"
                    tabIndex={0}
                    aria-label={`${item.label}: ${formatValue(values[index])}`}
                    aria-pressed={index === selectedIndex}
                    onClick={() => onSelect(index)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onSelect(index);
                      }
                    }}
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </figure>
  );
}
