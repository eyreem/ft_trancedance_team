import { useId } from 'react';

type MeterProps = { label: string; value: number; text: string };

/** A labelled share from 0 to 1. */
export default function Meter({ label, value, text }: MeterProps) {
  const id = useId();

  return (
    <div className="admin-meter">
      <label htmlFor={id}>
        <bdi>{label}</bdi>
        <strong>{text}</strong>
      </label>
      <progress id={id} className="bookit-progress" max={1} value={value} />
    </div>
  );
}
