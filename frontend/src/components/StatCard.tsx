import Card from './Card';

type StatCardProps = { label: string; value: string | number; hint?: string };

export default function StatCard(properties: StatCardProps)
{
  const { label, value, hint } = properties;

  return (
    <Card className="bookit-stat-card h-100">
      <p className="stat-card-label text-body-secondary fw-semibold mb-0">{label}</p>
      <p className="stat-card-value my-1">{value}</p>
      {hint && <p className="stat-card-hint text-body-secondary mb-0">{hint}</p>}
    </Card>
  );
}
