type AvatarProps = { name: string; size?: number };

export default function Avatar(properties: AvatarProps)
{
  const { name, size = 36 } = properties;

  const words = name.trim().split(/\s+/);
  const firstTwoWords = words.slice(0, 2);
  const letters = firstTwoWords.map((word) => word.charAt(0));
  const initials = letters.join('').toUpperCase() || '?';
  return (
    <span
      aria-hidden="true"
      className="bookit-avatar"
      style={{ width: size, height: size, fontSize: size * 0.35 }}
    >
      <span>{initials}</span>
    </span>
  );
}
