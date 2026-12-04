import EmptyState from './EmptyState';

type BarChartProps = {
  title: string;
  badge?: string;
  items: { label: string; value: number }[];
  emptyMessage?: string;
  formatValue?: (value: number) => string;
  activeIndex?: number;
  onSelect?: (index: number) => void;
};

/** Bars for one measure over time. Every value is written above its bar, so nothing depends on hover. */
export default function BarChart(properties: BarChartProps) {
  const { title, badge, items, emptyMessage = '', formatValue = String, activeIndex, onSelect } = properties;
  const max = Math.max(1, ...items.map((item) => item.value));

  return (
    <figure className="bookit-chart">
      <figcaption>
        <span>{title}</span>
        {badge && <span className="badge text-bg-secondary">{badge}</span>}
      </figcaption>
      {items.length === 0 ? (
        <EmptyState icon="bar-chart" title={emptyMessage} />
      ) : (
        <div className="bookit-chart-scroll" tabIndex={items.length > 12 ? 0 : undefined}>
          <ul className="bookit-chart-bars" role="list">
            {items.map((item, index) => {
              const active = index === activeIndex;
              const column = (
                <>
                  <span className="bookit-chart-value">{formatValue(item.value)}</span>
                  <span className="bookit-chart-track">
                    <span
                      className="bookit-chart-bar"
                      style={{ height: `${item.value / max * 100}%` }}
                    />
                  </span>
                  <span className="bookit-chart-label">{item.label}</span>
                </>
              );
              return (
                <li key={`${item.label}-${index}`}>
                  {onSelect ? (
                    <button
                      type="button"
                      className={active ? 'bookit-chart-column active' : 'bookit-chart-column'}
                      aria-pressed={active}
                      onClick={() => onSelect(index)}
                    >
                      {column}
                    </button>
                  ) : (
                    <div className={active ? 'bookit-chart-column active' : 'bookit-chart-column'}>{column}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </figure>
  );
}
