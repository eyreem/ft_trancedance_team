type BrandProps = { href?: string; onNavigate?: () => void };

export default function Brand(properties: BrandProps) {
  const { href = '/', onNavigate } = properties;

  return (
    <a
      className="bookit-brand"
      href={href}
      onClick={(event) => {
        if (
          onNavigate &&
          event.button === 0 &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.shiftKey &&
          !event.altKey
        ) {
          event.preventDefault();
          onNavigate();
        }
      }}
    >
      <span aria-hidden="true">B</span>BookIt
    </a>
  );
}
