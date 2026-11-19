import { Link } from 'react-router';

type BrandProps = { href?: string; onClick?: () => void };

export default function Brand(properties: BrandProps) {
  const { href = '/', onClick } = properties;
  const content = (
    <>
      <span aria-hidden="true">B</span>BookIt
    </>
  );

  if (href.startsWith('#')) {
    return (
      <a className="bookit-brand" href={href} onClick={onClick}>
        {content}
      </a>
    );
  }

  return (
    <Link className="bookit-brand" to={href} onClick={onClick}>
      {content}
    </Link>
  );
}
