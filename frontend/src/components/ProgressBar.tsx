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
      <div className="bookit-progress-heading">
        <label htmlFor={id}><bdi>{label}</bdi></label>
        {showValue && <strong>{text ?? `${Math.round(progress)}%`}</strong>}
      </div>
      <progress id={id} className="bookit-progress" max={100} value={progress} />
    </div>
  );
}
