import { Link } from 'react-router';

export type Stat = { id: string; label: string; value: string; hint?: string; to?: string };

export default function Stats({ items }: { items: Stat[] }) {
  return (
    <dl className={`admin-stats has-${items.length}`}>
      {items.map((item) => (
        <div key={item.id} className="admin-stat">
          <dt>
            {item.to ? (
              <Link className="admin-stat-link" to={item.to}>
                {item.label}
                <i className="bi bi-arrow-right" aria-hidden="true" />
              </Link>
            ) : item.label}
          </dt>
          <dd className="admin-stat-value">{item.value}</dd>
          {item.hint && <dd className="admin-stat-hint">{item.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}
