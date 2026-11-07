type AvatarProps = { name: string; src?: string; size?: number };

export default function Avatar(properties: AvatarProps) {
  const { name, src, size = 36 } = properties;

  const displayName = name.trim();
  const initials =
    displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join('')
      .toUpperCase() || '?';
  return (
    <span
      className="bookit-avatar"
      role="img"
      aria-label={displayName || 'User'}
      style={{ width: size, height: size, fontSize: size * 0.35 }}
    >
      <span aria-hidden="true">{initials}</span>
      {src && (
        <img
          key={src}
          src={src}
          alt=""
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
        />
      )}
    </span>
  );
}
