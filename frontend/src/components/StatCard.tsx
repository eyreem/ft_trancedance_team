import Card from './Card';

type StatCardProps = { label: string; value: string | number; hint?: string };

export default function StatCard(properties: StatCardProps) {
  const { label, value, hint } = properties;

  return (
    <Card className="h-100 stat-card">
      <p className="stat-card-label">{label}</p>
      <p className="stat-card-value">{value}</p>
      {hint && <p className="stat-card-hint">{hint}</p>}
    </Card>
  );
}
