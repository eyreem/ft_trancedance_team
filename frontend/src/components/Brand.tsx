import { Link } from 'react-router';

type BrandProps = { href?: string };

export default function Brand({ href = '/' }: BrandProps) {
  return (
    <Link className="bookit-brand" to={href}>
      <span aria-hidden="true">B</span>BookIt
    </Link>
  );
}
