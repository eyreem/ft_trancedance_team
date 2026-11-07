const paths = {
  overview: 'M3 3h18v18H3z M3 9h18 M9 9v12',
  applications: 'M9 12l2 2 4-4 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  rooms: 'M5 21V3h14v18 M9 7h1 M14 7h1 M9 11h1 M14 11h1 M10 21v-6h4v6',
  reservations: 'M4 5h16v16H4z M8 2v6 M16 2v6 M4 11h16',
  people:
    'M8 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M2 21v-3a6 6 0 0 1 12 0v3 M16 4a4 4 0 0 1 0 8 M17 15a5 5 0 0 1 5 5v1',
  reports: 'M4 20V11 M10 20V5 M16 20V8 M2 22h20',
  imports: 'M12 16V3 M7 8l5-5 5 5 M4 14v7h16v-7',
  key: 'M7 10V7a5 5 0 0 1 10 0v3 M5 10h14v12H5z',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4',
  menu: 'M4 6h16 M4 12h16 M4 18h16',
  arrow: 'M4 12h16 M14 6l6 6-6 6',
  download: 'M12 3v13 M7 11l5 5 5-5 M4 17v4h16v-4',
  file: 'M5 2h9l5 5v15H5z M14 2v6h5 M9 12h6 M9 16h6',
  check: 'M5 12l4 4L19 6',
  plus: 'M12 4v16 M4 12h16',
  search: 'M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16 M16 16l6 6',
};

export type IconName = keyof typeof paths;
type IconProps = { name: IconName; size?: number };

export default function Icon(properties: IconProps) {
  const { name, size = 18 } = properties;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`bookit-icon ${name === 'arrow' ? 'directional-icon' : ''}`}
    >
      <path d={paths[name]} />
    </svg>
  );
}
