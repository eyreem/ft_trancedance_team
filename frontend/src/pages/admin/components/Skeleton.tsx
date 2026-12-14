export default function Skeleton({ label }: { label: string }) {
  return (
    <div className="card card-body admin-skeleton d-grid gap-3" role="status">
      <span className="visually-hidden">{label}</span>
      {[8, 6, 9, 7, 5].map((width) => (
        <span key={width} className={`placeholder rounded col-${width}`} aria-hidden="true" />
      ))}
    </div>
  );
}
