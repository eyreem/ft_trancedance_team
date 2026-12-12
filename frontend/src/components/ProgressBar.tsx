import { useId } from 'react';

type ProgressBarProps = { value: number; label: string; showValue?: boolean; text?: string };

export default function ProgressBar(properties: ProgressBarProps)
{
  const { value, label, showValue = true, text } = properties;

  const id = useId();
  let progress = 0;
  if (Number.isFinite(value)) progress = Math.min(100, Math.max(0, value));

  return (
    <div>
      <div className="bookit-progress-heading d-flex align-items-baseline justify-content-between gap-3 mb-2">
        <span id={id}><bdi>{label}</bdi></span>
        {showValue && <strong>{text ?? `${Math.round(progress)}%`}</strong>}
      </div>
      <div className="progress" role="progressbar" aria-labelledby={id} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
        <div className="progress-bar" style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}
