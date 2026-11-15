import { useId } from 'react';

type ProgressBarProps = { value: number; label: string; showValue?: boolean };

export default function ProgressBar(properties: ProgressBarProps) {
  const { value, label, showValue = true } = properties;

  const id = useId();
  const progress = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
  return (
    <div>
      <div className="d-flex justify-content-between gap-2 small mb-1">
        <label htmlFor={id}>{label}</label>
        {showValue && <span>{Math.round(progress)}%</span>}
      </div>
      <progress id={id} className="bookit-progress" max={100} value={progress} />
    </div>
  );
}
