/** Placeholder shown while a page loads. It appears after a short delay, so fast loads never flash. */
export default function Skeleton({ label }: { label: string }) {
  return (
    <div className="card card-body admin-skeleton" role="status">
      <span className="visually-hidden">{label}</span>
      {[46, 34, 52, 40, 30].map((width, index) => (
        <div key={index} className="admin-skeleton-row" aria-hidden="true">
          <span className="admin-skeleton-dot" />
          <span className="admin-skeleton-bar" style={{ width: `${width}%` }} />
          <span className="admin-skeleton-bar is-short" />
        </div>
      ))}
    </div>
  );
}
