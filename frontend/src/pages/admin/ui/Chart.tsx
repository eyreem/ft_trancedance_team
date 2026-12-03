import Empty from './Empty';

type ChartProps = {
  title: string;
  items: { label: string; value: number }[];
  emptyMessage?: string;
  formatValue?: (value: number) => string;
  activeIndex?: number;
  onSelect?: (index: number) => void;
};

/** Bars for one measure over time. Every value is written above its bar, so nothing depends on hover. */
export default function Chart(properties: ChartProps) {
  const { title, items, emptyMessage = '', formatValue = String, activeIndex, onSelect } = properties;
  const max = Math.max(1, ...items.map((item) => item.value));

  return (
    <figure className="admin-chart">
      <figcaption>{title}</figcaption>
      {items.length === 0 ? (
        <Empty icon="bar-chart" title={emptyMessage} />
      ) : (
        <div className="admin-chart-scroll" tabIndex={items.length > 12 ? 0 : undefined}>
          <ul className="admin-chart-bars" role="list">
            {items.map((item, index) => {
              const active = index === activeIndex;
              const column = (
                <>
                  <span className="admin-chart-value">{formatValue(item.value)}</span>
                  <span className="admin-chart-track">
                    <span
                      className="admin-chart-bar"
                      style={{ height: `${item.value / max * 100}%` }}
                    />
                  </span>
                  <span className="admin-chart-label">{item.label}</span>
                </>
              );
              return (
                <li key={`${item.label}-${index}`}>
                  {onSelect ? (
                    <button
                      type="button"
                      className={active ? 'admin-chart-column active' : 'admin-chart-column'}
                      aria-pressed={active}
                      onClick={() => onSelect(index)}
                    >
                      {column}
                    </button>
                  ) : (
                    <div className={active ? 'admin-chart-column active' : 'admin-chart-column'}>{column}</div>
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
